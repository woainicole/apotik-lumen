import Link from "next/link";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getStockMap } from "@/lib/queries";
import { formatRupiah } from "@/lib/money";
import { EmptyState } from "@/components/ui/primitives";
import { CartItemControls } from "@/components/domain/CartItemControls";
import { GuestCartPanel } from "@/components/domain/GuestCartPanel";
import { ProductPlaceholder } from "@/components/domain/ProductPlaceholder";

export const dynamic = "force-dynamic";
export const metadata = { title: "Keranjang" };

type Row = {
  qty: number;
  product_id: string;
  products: {
    id: string;
    name: string;
    slug: string;
    price: number;
    unit: string;
    requires_rx: boolean;
    product_images: { storage_path: string; is_primary: boolean; sort_order: number }[];
  } | null;
};

export default async function CartPage() {
  const { user } = await getSession();
  if (!user) return <GuestCartPanel />;

  const supabase = await createClient();
  const { data } = await supabase
    .from("cart_items")
    .select("qty, product_id, products(id,name,slug,price,unit,requires_rx,product_images(storage_path,is_primary,sort_order))")
    .eq("user_id", user.id);

  const rows = (data ?? []) as unknown as Row[];
  const stock = await getStockMap(rows.map((r) => r.product_id));
  const subtotal = rows.reduce((sum, r) => sum + (r.products?.price ?? 0) * r.qty, 0);
  const needsRx = rows.some((r) => r.products?.requires_rx);

  if (rows.length === 0) {
    return (
      <div className="mx-auto max-w-[900px] px-6 py-16">
        <div className="label-xs mb-2">Keranjang</div>
        <h1 className="display-xl mb-8 text-[clamp(40px,7vw,60px)]">Keranjang kosong</h1>
        <EmptyState
          title="Belum ada produk"
          description="Jelajahi katalog dan tambahkan obat atau alat kesehatan yang Anda butuhkan."
          action={<Link href="/produk" className="pill-btn">Mulai belanja</Link>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8 md:px-6 md:py-12">
      <div className="label-xs mb-2">Keranjang</div>
      <h1 className="display-xl mb-8 text-[clamp(40px,7vw,60px)]">Keranjang belanja</h1>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          {rows.map((r) => {
            if (!r.products) return null;
            const p = r.products;
            const img = [...(p.product_images ?? [])].sort(
              (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
            )[0];
            const available = stock[r.product_id] ?? 0;
            return (
              <div key={r.product_id} className="flex gap-4 rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]">
                <Link href={`/produk/${p.slug}`} className="tile h-24 w-24 shrink-0 overflow-hidden bg-card-cream">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${img.storage_path}`}
                      alt={p.name}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <ProductPlaceholder name={p.name} />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link href={`/produk/${p.slug}`} className="font-display text-sm font-black uppercase leading-tight hover:underline">
                        {p.name}
                      </Link>
                      <div className="mt-1 text-xs text-nav-muted">{formatRupiah(p.price)} / {p.unit}</div>
                      {p.requires_rx && <div className="mt-1 text-[11px] font-semibold text-danger">Perlu resep dokter</div>}
                      {r.qty > available && (
                        <div className="mt-1 text-[11px] font-semibold text-danger">Stok tersedia hanya {available}</div>
                      )}
                    </div>
                    <div className="text-right text-sm font-bold tabular-nums">{formatRupiah(p.price * r.qty)}</div>
                  </div>
                  <div className="mt-3">
                    <CartItemControls productId={r.product_id} qty={r.qty} stock={Math.max(available, 1)} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)] lg:sticky lg:top-28">
          <h2 className="display-sm text-lg">Ringkasan</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-nav-muted">Subtotal ({rows.length} produk)</dt>
              <dd className="font-semibold tabular-nums">{formatRupiah(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-nav-muted">Ongkir</dt>
              <dd className="text-nav-muted">Dihitung saat checkout</dd>
            </div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-nav-line pt-3 text-base">
            <span className="font-semibold">Total sementara</span>
            <span className="display-sm text-xl">{formatRupiah(subtotal)}</span>
          </div>
          {needsRx && (
            <p className="mt-3 rounded-2xl bg-brand-yellow p-3 text-xs">
              Keranjang berisi obat keras. Siapkan foto/PDF resep untuk diunggah saat checkout.
            </p>
          )}
          <Link href="/checkout" className="pill-btn mt-5 w-full py-3">Lanjut ke Checkout</Link>
          <Link href="/produk" className="mt-3 block text-center text-xs font-semibold underline underline-offset-2">
            Lanjut belanja
          </Link>
        </aside>
      </div>
    </div>
  );
}
