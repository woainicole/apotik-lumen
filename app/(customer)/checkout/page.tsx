import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CheckoutForm } from "@/components/domain/CheckoutForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/checkout");

  const supabase = await createClient();
  const [{ data: cart }, { data: addresses }, { data: zones }, { data: settings }] = await Promise.all([
    supabase.from("cart_items").select("qty, product_id, products(id,name,price,requires_rx)").eq("user_id", user.id),
    supabase.from("addresses").select("*").eq("user_id", user.id).order("is_default", { ascending: false }),
    supabase.from("shipping_zones").select("district,fee,eta_minutes").order("district"),
    supabase.from("v_public_settings").select("key,value"),
  ]);

  const rows = (cart ?? []) as unknown as {
    qty: number;
    product_id: string;
    products: { id: string; name: string; price: number; requires_rx: boolean } | null;
  }[];

  if (rows.length === 0) redirect("/keranjang");

  const subtotal = rows.reduce((s, r) => s + (r.products?.price ?? 0) * r.qty, 0);
  const itemCount = rows.reduce((s, r) => s + r.qty, 0);
  const needsRx = rows.some((r) => r.products?.requires_rx);
  const settingsMap = Object.fromEntries((settings ?? []).map((s) => [s.key, s.value]));

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8 md:px-6 md:py-12">
      <div className="label-xs mb-2">Checkout</div>
      <h1 className="display-xl mb-2 text-[clamp(38px,7vw,58px)]">Selesaikan pesanan</h1>
      <p className="mb-8 max-w-2xl text-sm text-nav-muted">
        Periksa alamat, unggah resep bila diperlukan, lalu pilih metode pembayaran simulasi.
        Stok akan dialokasikan otomatis begitu pesanan dibuat.
      </p>

      <CheckoutForm
        userId={user.id}
        addresses={(addresses ?? []) as never}
        zones={(zones ?? []) as never}
        subtotal={subtotal}
        itemCount={itemCount}
        needsRx={needsRx}
        freeShippingMin={Number(settingsMap.free_shipping_min ?? 150000)}
        defaultFee={Number(settingsMap.default_shipping_fee ?? 15000)}
      />
    </div>
  );
}
