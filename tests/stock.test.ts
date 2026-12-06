import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, hasAdminEnv, signInAs } from "./helpers/env";

function addDaysIso(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

describe.skipIf(!hasAdminEnv)("Stok, FEFO & ledger invarian (live Supabase)", () => {
  const admin = adminClient();
  let staff: SupabaseClient;
  let customer: SupabaseClient;
  let customerId = "";
  let addressId = "";
  let productId = "";
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    staff = await signInAs("pegawai@lumen.test");
    customer = await signInAs("customer@lumen.test");
    const { data: u } = await customer.auth.getUser();
    customerId = u.user!.id;

    const { data: addr } = await customer
      .from("addresses")
      .select("id")
      .eq("user_id", customerId)
      .limit(1)
      .single();
    addressId = addr!.id;

    const { data: cat } = await admin.from("categories").select("id").limit(1).single();
    const stamp = Date.now();
    const { data: prod, error } = await admin
      .from("products")
      .insert({
        sku: `TEST-FEFO-${stamp}`,
        name: `Test FEFO ${stamp}`,
        slug: `test-fefo-${stamp}`,
        description: "Produk uji FEFO",
        drug_class: "BEBAS",
        requires_rx: false,
        price: 10000,
        cost_price: 7000,
        unit: "strip",
        category_id: cat!.id,
        is_active: true,
      })
      .select("id")
      .single();
    if (error) throw error;
    productId = prod.id;

    // Seed batches: 1 expired, 1 within safe_expiry_days (30d), 2 valid FEFO batches
    await admin.from("stock_batches").insert([
      { product_id: productId, batch_no: "B-EXP", quantity: 5, expiry_date: addDaysIso(-5) },
      { product_id: productId, batch_no: "B-SOON", quantity: 5, expiry_date: addDaysIso(10) },
    ]);
    await admin.from("stock_movements").insert([
      { product_id: productId, type: "INBOUND", qty_change: 5, ref_type: "TEST", note: "init exp" },
      { product_id: productId, type: "INBOUND", qty_change: 5, ref_type: "TEST", note: "init soon" },
    ]);

    // Update batch_id on initial movements for exact ledger invariant per batch/product
    const { data: initBatches } = await admin.from("stock_batches").select("id,batch_no").eq("product_id", productId);
    await admin.from("stock_movements").delete().eq("product_id", productId);
    for (const b of initBatches ?? []) {
      await admin.from("stock_movements").insert({
        product_id: productId,
        batch_id: b.id,
        type: "INBOUND",
        qty_change: 5,
        ref_type: "TEST",
        note: `init ${b.batch_no}`,
      });
    }

    const r1 = await staff.rpc("receive_batch", {
      p_product_id: productId,
      p_batch_no: "B-NEAR",
      p_quantity: 3,
      p_expiry_date: addDaysIso(45),
      p_note: "Batch lebih dekat",
    });
    if (r1.error) throw r1.error;

    const r2 = await staff.rpc("receive_batch", {
      p_product_id: productId,
      p_batch_no: "B-FAR",
      p_quantity: 5,
      p_expiry_date: addDaysIso(120),
      p_note: "Batch lebih jauh",
    });
    if (r2.error) throw r2.error;
  }, 30_000);

  afterAll(async () => {
    if (productId) {
      await admin.from("cart_items").delete().eq("product_id", productId);
      await admin.from("stock_movements").delete().eq("product_id", productId);
      if (createdOrderIds.length) {
        await admin.from("orders").delete().in("id", createdOrderIds);
      }
      await admin.from("order_items").delete().eq("product_id", productId);
      await admin.from("stock_batches").delete().eq("product_id", productId);
      await admin.from("products").delete().eq("id", productId);
    }
    await Promise.allSettled([staff?.auth.signOut(), customer?.auth.signOut()]);
  });

  it("v_product_stock hanya menghitung batch di luar safe_expiry_days", async () => {
    const { data } = await customer
      .from("v_product_stock")
      .select("sellable_qty")
      .eq("product_id", productId)
      .single();
    // Hanya B-NEAR (3) + B-FAR (5) = 8; B-EXP dan B-SOON diabaikan
    expect(data?.sellable_qty).toBe(8);
  });

  it("create_order mengalokasikan FEFO dan cancel mengembalikan stok + menulis CANCEL_RETURN", async () => {
    await customer.from("cart_items").delete().eq("user_id", customerId);
    await customer.from("cart_items").insert({ user_id: customerId, product_id: productId, qty: 4 });

    const created = await customer.rpc("create_order", {
      p_address_id: addressId,
      p_payment_method: "SIMULATED",
      p_rx_path: null,
    });
    expect(created.error).toBeNull();
    const order = created.data as { id: string };
    createdOrderIds.push(order.id);

    const { data: batchesAfterOrder } = await admin
      .from("stock_batches")
      .select("batch_no,quantity")
      .eq("product_id", productId);
    const qtyByBatch = Object.fromEntries((batchesAfterOrder ?? []).map((b) => [b.batch_no, b.quantity]));
    expect(qtyByBatch["B-NEAR"]).toBe(0);
    expect(qtyByBatch["B-FAR"]).toBe(4);
    expect(qtyByBatch["B-EXP"]).toBe(5);
    expect(qtyByBatch["B-SOON"]).toBe(5);

    const cancel = await customer.rpc("transition_order", {
      p_order_id: order.id,
      p_to: "CANCELLED",
      p_payload: { reason: "Batal uji FEFO" },
    });
    expect(cancel.error).toBeNull();

    const { data: batchesAfterCancel } = await admin
      .from("stock_batches")
      .select("batch_no,quantity")
      .eq("product_id", productId);
    const restored = Object.fromEntries((batchesAfterCancel ?? []).map((b) => [b.batch_no, b.quantity]));
    expect(restored["B-NEAR"]).toBe(3);
    expect(restored["B-FAR"]).toBe(5);

    const { data: cancelMoves } = await admin
      .from("stock_movements")
      .select("qty_change")
      .eq("product_id", productId)
      .eq("type", "CANCEL_RETURN")
      .eq("ref_id", order.id);
    const restoredSum = (cancelMoves ?? []).reduce((s, m) => s + m.qty_change, 0);
    expect(restoredSum).toBe(4);
  });

  it("adjust_stock menolak stok negatif dan menjaga invarian ledger", async () => {
    const { data: batch } = await admin
      .from("stock_batches")
      .select("id,quantity")
      .eq("product_id", productId)
      .eq("batch_no", "B-FAR")
      .single();

    const neg = await staff.rpc("adjust_stock", {
      p_batch_id: batch!.id,
      p_new_qty: -1,
      p_reason: "Uji negatif",
    });
    expect(neg.error?.message).toContain("STOK_NEGATIF");

    const adj = await staff.rpc("adjust_stock", {
      p_batch_id: batch!.id,
      p_new_qty: 4,
      p_reason: "Rusak 1 strip",
    });
    expect(adj.error).toBeNull();

    const [{ data: allBatches }, { data: allMoves }] = await Promise.all([
      admin.from("stock_batches").select("quantity").eq("product_id", productId),
      admin.from("stock_movements").select("qty_change").eq("product_id", productId),
    ]);
    const totalBatch = (allBatches ?? []).reduce((s, b) => s + b.quantity, 0);
    const totalLedger = (allMoves ?? []).reduce((s, m) => s + m.qty_change, 0);
    expect(totalBatch).toBe(totalLedger);
  });
});
