/**
 * E2E alur kritis terhadap Supabase hosted.
 * Jalankan: npm run e2e
 *
 * Alur: customer checkout → bayar simulasi → pegawai proses/packing/assign
 *       → kurir ambil/antar/selesai → verifikasi status & pembayaran.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anon) {
  console.error("NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY wajib ada di .env.local");
  process.exit(1);
}

const PASSWORD = "Demo1234!";

function loadEnv() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}

function client() {
  return createClient(url!, anon!, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function login(email: string) {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`login ${email}: ${error.message}`);
  const { data } = await c.auth.getUser();
  if (!data.user) throw new Error(`user ${email} tidak ditemukan`);
  return { c, user: data.user };
}

function step(label: string) {
  console.log(`\n▸ ${label}`);
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
  console.log(`  ✓ ${message}`);
}

async function main() {
  step("Login customer");
  const { c: customer, user: customerUser } = await login("customer@lumen.test");
  console.log(`  customer ${customerUser.id}`);

  step("Siapkan keranjang");
  const { data: address } = await customer
    .from("addresses")
    .select("id,district,label")
    .eq("user_id", customerUser.id)
    .order("is_default", { ascending: false })
    .limit(1)
    .maybeSingle();
  check(address, "customer punya alamat");

  const { data: stockRows } = await customer.from("v_product_stock").select("product_id,sellable_qty").gt("sellable_qty", 0);
  const stockIds = new Set((stockRows ?? []).map((r) => r.product_id as string));
  const { data: productRows } = await customer
    .from("products")
    .select("id,name,requires_rx,is_active")
    .eq("is_active", true)
    .eq("requires_rx", false)
    .limit(100);
  const product = (productRows ?? []).find((p) => stockIds.has(p.id as string));
  check(product, "ada produk non-resep dengan stok");

  await customer.from("cart_items").delete().eq("user_id", customerUser.id);
  const add = await customer.from("cart_items").insert({ user_id: customerUser.id, product_id: product!.id, qty: 1 });
  check(!add.error, "produk masuk keranjang");

  step("Buat pesanan (RPC create_order)");
  const created = await customer.rpc("create_order", {
    p_address_id: address!.id,
    p_payment_method: "SIMULATED",
    p_rx_path: null,
  });
  if (created.error) throw new Error(created.error.message);
  const order = created.data as { id: string; code: string; total: number };
  check(order.id && order.code, `pesanan ${order.code} dibuat`);

  step("Bayar simulasi");
  const paid = await customer.rpc("pay_simulated", { p_order_id: order.id, p_success: true });
  if (paid.error) throw new Error(paid.error.message);
  const { data: afterPay } = await customer.from("orders").select("status,payment_status").eq("id", order.id).single();
  check(afterPay?.status === "AWAITING_REVIEW", "status AWAITING_REVIEW");
  check(afterPay?.payment_status === "PAID", "pembayaran PAID");

  step("Login pegawai & proses");
  const { c: staff } = await login("pegawai@lumen.test");
  const { data: courier } = await staff.from("profiles").select("id,full_name").eq("role", "KURIR").eq("is_active", true).limit(1).maybeSingle();
  check(courier, "ada kurir aktif");

  for (const to of ["PROCESSING", "PACKED"]) {
    const res = await staff.rpc("transition_order", { p_order_id: order.id, p_to: to, p_payload: {} });
    if (res.error) throw new Error(`${to}: ${res.error.message}`);
    console.log(`  ✓ transisi ${to}`);
  }
  const assigned = await staff.rpc("assign_courier", { p_order_id: order.id, p_courier_id: courier!.id });
  if (assigned.error) throw new Error(`assign: ${assigned.error.message}`);
  console.log("  ✓ assign kurir");

  step("Login kurir & antar");
  const { c: courierClient } = await login("kurir@lumen.test");
  for (const to of ["PICKED_UP", "ON_DELIVERY"]) {
    const res = await courierClient.rpc("transition_order", { p_order_id: order.id, p_to: to, p_payload: {} });
    if (res.error) throw new Error(`${to}: ${res.error.message}`);
    console.log(`  ✓ transisi ${to}`);
  }
  const delivered = await courierClient.rpc("transition_order", {
    p_order_id: order.id,
    p_to: "DELIVERED",
    p_payload: { received_by: "Penerima Demo" },
  });
  if (delivered.error) throw new Error(`DELIVERED: ${delivered.error.message}`);

  step("Verifikasi akhir");
  const { data: final } = await staff
    .from("orders")
    .select("status,payment_status,received_by,courier_id")
    .eq("id", order.id)
    .single();
  check(final?.status === "DELIVERED", "status DELIVERED");
  check(final?.payment_status === "PAID", "pembayaran lunas");
  check(final?.received_by === "Penerima Demo", "nama penerima tersimpan");
  check(final?.courier_id === courier!.id, "kurir sesuai");

  const { data: events } = await staff
    .from("order_events")
    .select("status")
    .eq("order_id", order.id)
    .order("created_at");
  const statuses = (events ?? []).map((e) => e.status);
  for (const expected of ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED", "PICKED_UP", "ON_DELIVERY", "DELIVERED"]) {
    check(statuses.includes(expected), `event ${expected}`);
  }

  console.log(`\nSelesai: ${order.code} berhasil dikirim.`);
  await Promise.allSettled([customer.auth.signOut(), staff.auth.signOut(), courierClient.auth.signOut()]);
}

main().catch((err) => {
  console.error("\nE2E gagal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
