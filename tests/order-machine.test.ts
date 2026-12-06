import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, hasAdminEnv, signInAs } from "./helpers/env";

function addDaysIso(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

describe.skipIf(!hasAdminEnv)("State machine pesanan, resep & checkout paralel (live Supabase)", () => {
  const admin = adminClient();
  let customerA: SupabaseClient;
  let customerB: SupabaseClient;
  let staff: SupabaseClient;
  let courier: SupabaseClient;
  let customerAId = "";
  let customerBId = "";
  let addrAId = "";
  let addrBId = "";
  let courierId = "";
  let rxProductId = "";
  let lastStockProductId = "";
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    customerA = await signInAs("customer@lumen.test");
    customerB = await signInAs("customer2@lumen.test");
    staff = await signInAs("pegawai@lumen.test");
    courier = await signInAs("kurir@lumen.test");

    const [{ data: uA }, { data: uB }, { data: uK }] = await Promise.all([
      customerA.auth.getUser(),
      customerB.auth.getUser(),
      courier.auth.getUser(),
    ]);
    customerAId = uA.user!.id;
    customerBId = uB.user!.id;
    courierId = uK.user!.id;

    const [{ data: aA }, { data: aB }] = await Promise.all([
      customerA.from("addresses").select("id").eq("user_id", customerAId).limit(1).single(),
      customerB.from("addresses").select("id").eq("user_id", customerBId).limit(1).single(),
    ]);
    addrAId = aA!.id;
    addrBId = aB!.id;

    const { data: cat } = await admin.from("categories").select("id").limit(1).single();
    const stamp = Date.now();

    const { data: pRx, error: e1 } = await admin
      .from("products")
      .insert({
        sku: `TEST-RX-${stamp}`,
        name: `Test Obat Keras ${stamp}`,
        slug: `test-rx-${stamp}`,
        description: "Produk uji resep",
        drug_class: "KERAS",
        requires_rx: true,
        price: 25000,
        cost_price: 15000,
        unit: "strip",
        category_id: cat!.id,
        is_active: true,
      })
      .select("id")
      .single();
    if (e1) throw e1;
    rxProductId = pRx.id;

    const { data: pLast, error: e2 } = await admin
      .from("products")
      .insert({
        sku: `TEST-LAST-${stamp}`,
        name: `Test Stok Terakhir ${stamp}`,
        slug: `test-last-${stamp}`,
        description: "Produk uji race condition",
        drug_class: "BEBAS",
        requires_rx: false,
        price: 12000,
        cost_price: 8000,
        unit: "botol",
        category_id: cat!.id,
        is_active: true,
      })
      .select("id")
      .single();
    if (e2) throw e2;
    lastStockProductId = pLast.id;

    await staff.rpc("receive_batch", {
      p_product_id: rxProductId,
      p_batch_no: "RX-B1",
      p_quantity: 5,
      p_expiry_date: addDaysIso(180),
      p_note: "Batch uji rx",
    });
    await staff.rpc("receive_batch", {
      p_product_id: lastStockProductId,
      p_batch_no: "LAST-B1",
      p_quantity: 1,
      p_expiry_date: addDaysIso(180),
      p_note: "Batch stok terakhir",
    });
  }, 30_000);

  afterAll(async () => {
    const pids = [rxProductId, lastStockProductId].filter(Boolean);
    if (pids.length) {
      await admin.from("cart_items").delete().in("product_id", pids);
      await admin.from("stock_movements").delete().in("product_id", pids);
      if (createdOrderIds.length) {
        await admin.from("orders").delete().in("id", createdOrderIds);
      }
      await admin.from("order_items").delete().in("product_id", pids);
      await admin.from("stock_batches").delete().in("product_id", pids);
      await admin.from("products").delete().in("id", pids);
    }
    await Promise.allSettled([
      customerA?.auth.signOut(),
      customerB?.auth.signOut(),
      staff?.auth.signOut(),
      courier?.auth.signOut(),
    ]);
  });

  it("menolak obat keras tanpa resep, transisi ilegal, serta mendukung tolak→upload ulang→DELIVERY_FAILED→DELIVERED", async () => {
    await customerA.from("cart_items").delete().eq("user_id", customerAId);
    await customerA.from("cart_items").insert({ user_id: customerAId, product_id: rxProductId, qty: 1 });

    const noRx = await customerA.rpc("create_order", {
      p_address_id: addrAId,
      p_payment_method: "COD",
      p_rx_path: null,
    });
    expect(noRx.error?.message).toContain("RESEP_WAJIB");

    const okOrder = await customerA.rpc("create_order", {
      p_address_id: addrAId,
      p_payment_method: "COD",
      p_rx_path: `${customerAId}/dummy-rx.jpg`,
    });
    expect(okOrder.error).toBeNull();
    const orderId = (okOrder.data as { id: string }).id;
    createdOrderIds.push(orderId);

    // Tidak boleh ke PROCESSING sebelum resep disetujui
    const preApprove = await staff.rpc("transition_order", { p_order_id: orderId, p_to: "PROCESSING", p_payload: {} });
    expect(preApprove.error?.message).toContain("RESEP_BELUM_DISETUJUI");

    // Tolak resep → reupload → setujui
    const rej = await staff.rpc("review_prescription", { p_order_id: orderId, p_approve: false, p_reason: "Foto buram" });
    expect(rej.error).toBeNull();
    const reup = await customerA.rpc("reupload_prescription", { p_order_id: orderId, p_path: `${customerAId}/rx2.jpg` });
    expect(reup.error).toBeNull();
    const app = await staff.rpc("review_prescription", { p_order_id: orderId, p_approve: true, p_reason: null });
    expect(app.error).toBeNull();

    // Customer tidak boleh memproses pesanan
    const custProc = await customerA.rpc("transition_order", { p_order_id: orderId, p_to: "PROCESSING", p_payload: {} });
    expect(custProc.error?.message).toContain("TRANSISI_ILEGAL");

    // Tidak boleh lompat langsung ke PACKED dari AWAITING_REVIEW
    const skipPacked = await staff.rpc("transition_order", { p_order_id: orderId, p_to: "PACKED", p_payload: {} });
    expect(skipPacked.error?.message).toContain("TRANSISI_ILEGAL");

    await staff.rpc("transition_order", { p_order_id: orderId, p_to: "PROCESSING", p_payload: {} });
    await staff.rpc("transition_order", { p_order_id: orderId, p_to: "PACKED", p_payload: {} });

    // Customer tidak boleh batal setelah PACKED
    const lateCancel = await customerA.rpc("transition_order", {
      p_order_id: orderId,
      p_to: "CANCELLED",
      p_payload: { reason: "Telat batal" },
    });
    expect(lateCancel.error?.message).toContain("TIDAK_BISA_BATAL");

    // Assign ke user non-kurir harus ditolak
    const badCourier = await staff.rpc("assign_courier", { p_order_id: orderId, p_courier_id: customerAId });
    expect(badCourier.error?.message).toContain("KURIR_TIDAK_VALID");

    const assigned = await staff.rpc("assign_courier", { p_order_id: orderId, p_courier_id: courierId });
    expect(assigned.error).toBeNull();

    // Kurir tidak boleh lompat langsung ke DELIVERED
    const skipDeliv = await courier.rpc("transition_order", {
      p_order_id: orderId,
      p_to: "DELIVERED",
      p_payload: { received_by: "Budi" },
    });
    expect(skipDeliv.error?.message).toContain("TRANSISI_ILEGAL");

    await courier.rpc("transition_order", { p_order_id: orderId, p_to: "PICKED_UP", p_payload: {} });
    await courier.rpc("transition_order", { p_order_id: orderId, p_to: "ON_DELIVERY", p_payload: {} });

    // DELIVERY_FAILED wajib fail_reason
    const failNoReason = await courier.rpc("transition_order", {
      p_order_id: orderId,
      p_to: "DELIVERY_FAILED",
      p_payload: {},
    });
    expect(failNoReason.error?.message).toContain("ALASAN_GAGAL_WAJIB");

    const failed = await courier.rpc("transition_order", {
      p_order_id: orderId,
      p_to: "DELIVERY_FAILED",
      p_payload: { fail_reason: "Rumah kosong", note: "Rumah kosong" },
    });
    expect(failed.error).toBeNull();

    // Pegawai kirim ulang → kurir antar → selesai COD harus PAID
    await staff.rpc("assign_courier", { p_order_id: orderId, p_courier_id: courierId });
    await courier.rpc("transition_order", { p_order_id: orderId, p_to: "PICKED_UP", p_payload: {} });
    await courier.rpc("transition_order", { p_order_id: orderId, p_to: "ON_DELIVERY", p_payload: {} });

    const delivNoName = await courier.rpc("transition_order", {
      p_order_id: orderId,
      p_to: "DELIVERED",
      p_payload: {},
    });
    expect(delivNoName.error?.message).toContain("PENERIMA_WAJIB");

    const delivOk = await courier.rpc("transition_order", {
      p_order_id: orderId,
      p_to: "DELIVERED",
      p_payload: { received_by: "Ibu Rina" },
    });
    expect(delivOk.error).toBeNull();
    expect((delivOk.data as { payment_status: string }).payment_status).toBe("PAID");
  }, 30_000);

  it("checkout paralel pada stok terakhir hanya meloloskan satu pesanan", async () => {
    await Promise.all([
      customerA.from("cart_items").delete().eq("user_id", customerAId),
      customerB.from("cart_items").delete().eq("user_id", customerBId),
    ]);
    await Promise.all([
      customerA.from("cart_items").insert({ user_id: customerAId, product_id: lastStockProductId, qty: 1 }),
      customerB.from("cart_items").insert({ user_id: customerBId, product_id: lastStockProductId, qty: 1 }),
    ]);

    const [resA, resB] = await Promise.all([
      customerA.rpc("create_order", { p_address_id: addrAId, p_payment_method: "SIMULATED", p_rx_path: null }),
      customerB.rpc("create_order", { p_address_id: addrBId, p_payment_method: "SIMULATED", p_rx_path: null }),
    ]);

    const successes = [resA, resB].filter((r) => !r.error);
    const failures = [resA, resB].filter((r) => r.error);
    for (const s of successes) {
      createdOrderIds.push((s.data as { id: string }).id);
    }

    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(failures[0].error?.message).toContain("STOK_TIDAK_CUKUP");

    const { data: batch } = await admin
      .from("stock_batches")
      .select("quantity")
      .eq("product_id", lastStockProductId)
      .single();
    expect(batch?.quantity).toBe(0);
  });
});
