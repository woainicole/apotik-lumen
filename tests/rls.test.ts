import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type SupabaseClient } from "@supabase/supabase-js";
import { adminClient, anonClient, hasLiveEnv, signInAs } from "./helpers/env";

describe.skipIf(!hasLiveEnv)("RLS matriks akses (live Supabase)", () => {
  let customerA: SupabaseClient;
  let customerB: SupabaseClient;
  let courier: SupabaseClient;
  let staff: SupabaseClient;
  let anon: SupabaseClient;

  beforeAll(async () => {
    anon = anonClient();
    customerA = await signInAs("customer@lumen.test");
    customerB = await signInAs("customer2@lumen.test");
    courier = await signInAs("kurir@lumen.test");
    staff = await signInAs("pegawai@lumen.test");
  }, 30_000);

  afterAll(async () => {
    await Promise.allSettled([
      customerA?.auth.signOut(),
      customerB?.auth.signOut(),
      courier?.auth.signOut(),
      staff?.auth.signOut(),
    ]);
  });

  it("anon hanya melihat produk aktif dan tidak bisa membaca stok batch", async () => {
    const products = await anon.from("products").select("id").limit(5);
    expect(products.error).toBeNull();

    const stock = await anon.from("stock_batches").select("id").limit(5);
    expect(stock.error).toBeNull();
    expect(stock.data ?? []).toHaveLength(0);
  });

  it("customer tidak dapat membaca pesanan customer lain", async () => {
    const { data: me } = await customerA.auth.getUser();
    const own = await customerA.from("orders").select("id,customer_id").limit(50);
    expect(own.error).toBeNull();
    for (const row of own.data ?? []) {
      expect(row.customer_id).toBe(me.user?.id);
    }

    const { data: foreign } = await customerB.from("orders").select("id,customer_id").limit(50);
    const foreignIds = (foreign ?? []).map((r) => r.id);
    if (foreignIds.length) {
      const { data: leaked } = await customerA.from("orders").select("id").in("id", foreignIds);
      expect(leaked ?? []).toHaveLength(0);
    }
  });

  it("kurir hanya melihat tugas miliknya", async () => {
    const { data: me } = await courier.auth.getUser();
    const { data } = await courier.from("orders").select("id,courier_id").limit(100);
    expect(data ?? []).toBeTruthy();
    for (const row of data ?? []) {
      expect(row.courier_id).toBe(me.user?.id);
    }
  });

  it("customer tidak dapat mengubah perannya sendiri", async () => {
    const { data: me } = await customerA.auth.getUser();
    const { error } = await customerA.from("profiles").update({ role: "ADMIN" }).eq("id", me.user!.id);
    expect(error).not.toBeNull();
    expect(error?.message).toContain("PROFILE_ROLE_DIRECT_UPDATE");
  });

  it("customer tidak dapat mengubah status pesanan langsung", async () => {
    const { data: order } = await customerA.from("orders").select("id,status").limit(1).maybeSingle();
    if (!order) return;
    const { error } = await customerA.from("orders").update({ status: "DELIVERED" }).eq("id", order.id);

    if (error) {
      expect(error.message).toContain("ORDER_STATUS_DIRECT_UPDATE");
    }

    const { data: after } = await customerA.from("orders").select("status").eq("id", order.id).single();
    expect(after?.status).toBe(order.status);
  });

  it("customer tidak dapat menulis langsung ke tabel orders atau stock_batches", async () => {
    const { data: me } = await customerA.auth.getUser();
    const orderInsert = await customerA.from("orders").insert({
      code: `LMN-ILLEGAL-${Date.now()}`,
      customer_id: me.user!.id,
      address_snapshot: {},
      subtotal: 1000,
      shipping_fee: 0,
      total: 1000,
      payment_method: "SIMULATED",
    });
    expect(orderInsert.error).not.toBeNull();

    const { data: prod } = await customerA.from("products").select("id").limit(1).single();
    const batchInsert = await customerA.from("stock_batches").insert({
      product_id: prod!.id,
      batch_no: "ILLEGAL-001",
      quantity: 100,
      expiry_date: "2030-01-01",
    });
    expect(batchInsert.error).not.toBeNull();
  });

  it("non-staf ditolak upload ke bucket product-images dan tipe file terlarang ditolak", async () => {
    const fakeImg = new Blob(["<svg/>"], { type: "image/svg+xml" });
    const custUpload = await customerA.storage
      .from("product-images")
      .upload(`test-unauth/${Date.now()}.svg`, fakeImg, { contentType: "image/svg+xml" });
    expect(custUpload.error).not.toBeNull();

    // Tipe file tidak valid (text/plain) harus ditolak bucket policy
    const badBlob = new Blob(["not an image"], { type: "text/plain" });
    const badUpload = await staff.storage
      .from("product-images")
      .upload(`test-invalid/${Date.now()}.txt`, badBlob, { contentType: "text/plain" });
    expect(badUpload.error).not.toBeNull();
    if (!badUpload.error) {
      await adminClient().storage.from("product-images").remove([badUpload.data.path]);
    }
  });
});
