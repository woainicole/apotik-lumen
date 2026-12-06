"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addToCart } from "@/lib/actions/cart";
import { toast } from "@/components/ui/Toaster";
import { formatRupiah } from "@/lib/money";

export function BuyBox({
  productId,
  productName,
  price,
  stock,
  isLoggedIn,
}: {
  productId: string;
  productName: string;
  price: number;
  stock: number;
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [pending, startTransition] = useTransition();

  function addLocally() {
    const raw = localStorage.getItem("lumen_cart");
    const cart: { product_id: string; qty: number }[] = raw ? JSON.parse(raw) : [];
    const found = cart.find((c) => c.product_id === productId);
    if (found) found.qty = Math.min(stock, found.qty + qty);
    else cart.push({ product_id: productId, qty: Math.min(stock, qty) });
    localStorage.setItem("lumen_cart", JSON.stringify(cart));
    window.dispatchEvent(new Event("lumen-cart-updated"));
    toast(`${productName} ditambahkan ke keranjang (belum masuk).`);
  }

  function submit() {
    if (stock <= 0) return;
    if (!isLoggedIn) {
      addLocally();
      return;
    }
    startTransition(async () => {
      const res = await addToCart(productId, qty);
      if (res.ok) {
        toast(res.message ?? "Ditambahkan.");
        router.refresh();
      } else toast(res.error ?? "Gagal menambahkan.", "error");
    });
  }

  return (
    <div className="mt-6">
      <div className="mb-4 flex items-center justify-between">
        <span className="label-xs">Jumlah</span>
        <div className="flex items-center gap-1 rounded-full border border-nav-rule bg-white p-1">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1}
            className="flex h-9 w-9 items-center justify-center rounded-full text-lg hover:bg-black/5 disabled:opacity-30"
            aria-label="Kurangi jumlah"
          >
            −
          </button>
          <span className="w-10 text-center font-semibold tabular-nums" aria-live="polite">{qty}</span>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(stock, q + 1))}
            disabled={qty >= stock}
            className="flex h-9 w-9 items-center justify-center rounded-full text-lg hover:bg-black/5 disabled:opacity-30"
            aria-label="Tambah jumlah"
          >
            +
          </button>
        </div>
      </div>
      <div className="mb-4 flex items-baseline justify-between border-t border-nav-line pt-3">
        <span className="text-sm text-nav-muted">Subtotal</span>
        <span className="display-sm text-xl">{formatRupiah(price * qty)}</span>
      </div>
      <button onClick={submit} disabled={pending || stock <= 0} className="pill-btn w-full py-3.5">
        {stock <= 0 ? "Stok Habis" : pending ? "Menambahkan…" : "Tambah ke Keranjang"}
      </button>
      <p className="mt-3 text-center text-xs text-nav-muted">
        {stock > 0 ? `Stok tersedia: ${stock}` : "Produk sedang tidak tersedia"}
      </p>
    </div>
  );
}
