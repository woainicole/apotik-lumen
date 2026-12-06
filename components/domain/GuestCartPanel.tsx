"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/money";
import { EmptyState } from "@/components/ui/primitives";
import { ProductPlaceholder } from "@/components/domain/ProductPlaceholder";
import { toast } from "@/components/ui/Toaster";

const KEY = "lumen_cart";

type StoredItem = { product_id: string; qty: number };
type ProductInfo = {
  id: string;
  name: string;
  slug: string;
  price: number;
  unit: string;
  requires_rx: boolean;
  product_images: { storage_path: string; is_primary: boolean; sort_order: number }[];
};

export function GuestCartPanel() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<StoredItem[]>([]);
  const [products, setProducts] = useState<Record<string, ProductInfo>>({});
  const [stock, setStock] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    async function load() {
      let stored: StoredItem[] = [];
      try {
        const raw = localStorage.getItem(KEY);
        stored = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(stored)) stored = [];
      } catch {
        stored = [];
      }
      if (!active) return;
      setItems(stored);
      if (stored.length === 0) {
        setLoading(false);
        return;
      }

      const ids = stored.map((i) => i.product_id);
      const supabase = createClient();
      const [{ data: prodRows }, { data: stockRows }] = await Promise.all([
        supabase
          .from("products")
          .select("id,name,slug,price,unit,requires_rx,product_images(storage_path,is_primary,sort_order)")
          .in("id", ids)
          .eq("is_active", true),
        supabase.from("v_product_stock").select("product_id,sellable_qty").in("product_id", ids),
      ]);
      if (!active) return;
      const pMap: Record<string, ProductInfo> = {};
      for (const p of (prodRows ?? []) as unknown as ProductInfo[]) pMap[p.id] = p;
      const sMap: Record<string, number> = {};
      for (const s of stockRows ?? []) sMap[s.product_id as string] = Number(s.sellable_qty ?? 0);
      setProducts(pMap);
      setStock(sMap);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  function sync(next: StoredItem[]) {
    setItems(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("lumen-cart-updated"));
  }

  function changeQty(productId: string, nextQty: number) {
    const max = stock[productId] ?? 1;
    if (nextQty > max) return toast(`Stok tersedia hanya ${max}.`, "error");
    if (nextQty <= 0) return remove(productId);
    sync(items.map((it) => (it.product_id === productId ? { ...it, qty: nextQty } : it)));
  }

  function remove(productId: string) {
    sync(items.filter((it) => it.product_id !== productId));
    toast("Produk dihapus dari keranjang.");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[900px] px-6 py-16">
        <div className="h-10 w-60 animate-pulse rounded-full bg-black/10" />
        <div className="mt-6 h-40 animate-pulse rounded-tile bg-black/[0.06]" />
      </div>
    );
  }

  const validItems = items.filter((it) => products[it.product_id]);
  if (validItems.length === 0) {
    return (
      <div className="mx-auto max-w-[900px] px-6 py-16">
        <div className="label-xs mb-2">Keranjang</div>
        <h1 className="display-xl mb-8 text-[clamp(40px,7vw,60px)]">Keranjang kosong</h1>
        <EmptyState
          title="Belum ada produk"
          description="Jelajahi katalog atau masuk untuk melihat keranjang akun Anda."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/produk" className="pill-btn">Mulai belanja</Link>
              <Link href="/login?next=/keranjang" className="pill-ghost">Masuk</Link>
            </div>
          }
        />
      </div>
    );
  }

  const subtotal = validItems.reduce((sum, it) => sum + (products[it.product_id]?.price ?? 0) * it.qty, 0);
  const needsRx = validItems.some((it) => products[it.product_id]?.requires_rx);

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8 md:px-6 md:py-12">
      <div className="label-xs mb-2">Keranjang sementara</div>
      <h1 className="display-xl mb-8 text-[clamp(40px,7vw,60px)]">Keranjang belanja</h1>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          {validItems.map((it) => {
            const p = products[it.product_id];
            const img = [...(p.product_images ?? [])].sort(
              (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
            )[0];
            const available = stock[it.product_id] ?? 0;
            return (
              <div key={it.product_id} className="flex gap-4 rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]">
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
                    </div>
                    <div className="text-right text-sm font-bold tabular-nums">{formatRupiah(p.price * it.qty)}</div>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex items-center gap-1 rounded-full border border-nav-rule bg-white p-1">
                      <button
                        type="button"
                        disabled={it.qty <= 1}
                        onClick={() => changeQty(it.product_id, it.qty - 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 disabled:opacity-30"
                        aria-label="Kurangi jumlah"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm font-semibold tabular-nums">{it.qty}</span>
                      <button
                        type="button"
                        disabled={it.qty >= available}
                        onClick={() => changeQty(it.product_id, it.qty + 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 disabled:opacity-30"
                        aria-label="Tambah jumlah"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(it.product_id)}
                      className="text-xs font-semibold text-danger underline underline-offset-2"
                    >
                      Hapus
                    </button>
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
              <dt className="text-nav-muted">Subtotal ({validItems.length} produk)</dt>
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
          <Link href="/login?next=/keranjang" className="pill-btn mt-5 w-full py-3">
            Masuk untuk Checkout
          </Link>
          <p className="mt-2 text-center text-[11px] text-nav-muted">
            Keranjang Anda otomatis digabung setelah masuk.
          </p>
        </aside>
      </div>
    </div>
  );
}
