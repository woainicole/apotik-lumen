import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, hasAdminEnv, signInAs } from "./helpers/env";

function addDaysIso(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

describe.skipIf(!hasAdminEnv)("Stock opname: threshold, drift, double-session & write-off (live Supabase)", () => {
  const admin = adminClient();
  let staff: SupabaseClient;
  let adminUser: SupabaseClient;
  let productId = "";
  let batchId = "";
  const sessionIds: string[] = [];

  beforeAll(async () => {
    staff = await signInAs("pegawai@lumen.test");
    adminUser = await signInAs("admin@lumen.test");

    const { data: cat } = await admin.from("categories").select("id").limit(1).single();
    const stamp = Date.now();
    // cost_price = 100.000 sehingga selisih 1 unit <= threshold (500.000) dan selisih 6 unit > threshold
    const { data: prod, error } = await admin
      .from("products")
      .insert({
        sku: `TEST-OPN-${stamp}`,
        name: `Test Opname ${stamp}`,
        slug: `test-opname-${stamp}`,
        description: "Produk uji opname",
        drug_class: "BEBAS",
        requires_rx: false,
        price: 120000,
        cost_price: 100000,
        unit: "box",
        category_id: cat!.id,
        is_active: true,
      })
      .select("id")
      .single();
    if (error) throw error;
    productId = prod.id;

    const rec = await staff.rpc("receive_batch", {
      p_product_id: productId,
      p_batch_no: "OPN-B1",
      p_quantity: 10,
      p_expiry_date: addDaysIso(90),
      p_note: "Batch uji opname",
    });
    if (rec.error) throw rec.error;
    batchId = rec.data as string;
  }, 45_000);

  afterAll(async () => {
    if (productId) {
      await admin.from("stock_movements").delete().eq("product_id", productId);
      if (sessionIds.length) {
        await admin.from("opname_sessions").delete().in("id", sessionIds);
      }
      await admin.from("opname_items").delete().eq("product_id", productId);
      await admin.from("stock_batches").delete().eq("product_id", productId);
      await admin.from("products").delete().eq("id", productId);
    }
    await Promise.allSettled([staff?.auth.signOut(), adminUser?.auth.signOut()]);
  });

  it("mencegah sesi ganda, menolak stok negatif/tanpa alasan, dan auto-apply <= threshold dengan EXPIRED_WRITEOFF", async () => {
    const s1 = await staff.rpc("create_opname", { p_scope: { type: "PRODUCTS", ids: [productId] }, p_note: "Uji 1" });
    expect(s1.error).toBeNull();
    const sid = (s1.data as { id: string }).id;
    sessionIds.push(sid);

    // Double session guard
    const sDup = await staff.rpc("create_opname", { p_scope: { type: "PRODUCTS", ids: [productId] }, p_note: "Ganda" });
    expect(sDup.error?.message).toContain("SESI_GANDA");

    const { data: item } = await staff.from("opname_items").select("id").eq("session_id", sid).single();

    // Qty negatif ditolak
    const negSave = await staff.rpc("save_opname_items", {
      p_session_id: sid,
      p_items: [{ item_id: item!.id, physical_qty: -2, reason: "hilang", note: "" }],
    });
    expect(negSave.error?.message).toContain("STOK_NEGATIF");

    // Selisih tanpa alasan ditolak saat submit
    await staff.rpc("save_opname_items", {
      p_session_id: sid,
      p_items: [{ item_id: item!.id, physical_qty: 8, reason: "", note: "" }],
    });
    const noReason = await staff.rpc("submit_opname", { p_session_id: sid, p_confirm_drift: false });
    expect(noReason.error?.message).toContain("ALASAN_WAJIB");

    // Alasan kedaluwarsa, selisih 2 * 100.000 = 200.000 <= 500.000 → APPLIED langsung
    await staff.rpc("save_opname_items", {
      p_session_id: sid,
      p_items: [{ item_id: item!.id, physical_qty: 8, reason: "kedaluwarsa", note: "2 box rusak exp" }],
    });
    const sub = await staff.rpc("submit_opname", { p_session_id: sid, p_confirm_drift: false });
    expect(sub.error).toBeNull();
    expect((sub.data as { status: string }).status).toBe("APPLIED");

    const { data: batch } = await admin.from("stock_batches").select("quantity").eq("id", batchId).single();
    expect(batch?.quantity).toBe(8);

    const { data: mv } = await admin
      .from("stock_movements")
      .select("type,qty_change")
      .eq("ref_id", sid)
      .single();
    expect(mv?.type).toBe("EXPIRED_WRITEOFF");
    expect(mv?.qty_change).toBe(-2);
  });

  it("mendeteksi drift, melewati threshold → PENDING_APPROVAL, reject tidak ubah stok, approve mengubah stok", async () => {
    // Sesi 2: snapshot qty = 8
    const s2 = await staff.rpc("create_opname", { p_scope: { type: "PRODUCTS", ids: [productId] }, p_note: "Uji drift & reject" });
    expect(s2.error).toBeNull();
    const sid2 = (s2.data as { id: string }).id;
    sessionIds.push(sid2);
    const { data: item2 } = await staff.from("opname_items").select("id").eq("session_id", sid2).single();

    // Stok berubah di luar sesi (8 -> 9) sehingga memicu drift
    await staff.rpc("adjust_stock", { p_batch_id: batchId, p_new_qty: 9, p_reason: "Temuan 1 box" });

    // Hitung fisik = 3 (selisih terhadap stok saat submit 9 = -6 -> |6|*100k = 600k > 500k)
    await staff.rpc("save_opname_items", {
      p_session_id: sid2,
      p_items: [{ item_id: item2!.id, physical_qty: 3, reason: "hilang", note: "Selisih besar" }],
    });

    const driftErr = await staff.rpc("submit_opname", { p_session_id: sid2, p_confirm_drift: false });
    expect(driftErr.error?.message).toContain("DRIFT_PERLU_KONFIRMASI");

    const subPending = await staff.rpc("submit_opname", { p_session_id: sid2, p_confirm_drift: true });
    expect(subPending.error).toBeNull();
    expect((subPending.data as { status: string }).status).toBe("PENDING_APPROVAL");

    // Reject tidak mengubah stok (tetap 9)
    const rej = await adminUser.rpc("reject_opname", { p_session_id: sid2, p_reason: "Hitung ulang" });
    expect(rej.error).toBeNull();
    const { data: batchAfterRej } = await admin.from("stock_batches").select("quantity").eq("id", batchId).single();
    expect(batchAfterRej?.quantity).toBe(9);

    // Sesi 3: approve mengubah stok 9 -> 3
    const s3 = await staff.rpc("create_opname", { p_scope: { type: "PRODUCTS", ids: [productId] }, p_note: "Uji approve" });
    const sid3 = (s3.data as { id: string }).id;
    sessionIds.push(sid3);
    const { data: item3 } = await staff.from("opname_items").select("id").eq("session_id", sid3).single();
    await staff.rpc("save_opname_items", {
      p_session_id: sid3,
      p_items: [{ item_id: item3!.id, physical_qty: 3, reason: "hilang", note: "Konfirmasi ulang" }],
    });
    const sub3 = await staff.rpc("submit_opname", { p_session_id: sid3, p_confirm_drift: false });
    expect((sub3.data as { status: string }).status).toBe("PENDING_APPROVAL");

    const app = await adminUser.rpc("approve_opname", { p_session_id: sid3 });
    expect(app.error).toBeNull();

    const [{ data: batchFinal }, { data: moves }] = await Promise.all([
      admin.from("stock_batches").select("quantity").eq("id", batchId).single(),
      admin.from("stock_movements").select("qty_change").eq("product_id", productId),
    ]);
    expect(batchFinal?.quantity).toBe(3);
    const ledgerSum = (moves ?? []).reduce((s, m) => s + m.qty_change, 0);
    expect(ledgerSum).toBe(batchFinal?.quantity);
  }, 30_000);
});
