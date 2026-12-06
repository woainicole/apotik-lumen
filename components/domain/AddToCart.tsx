"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addToCart } from "@/lib/actions/cart";
import { toast } from "@/components/ui/Toaster";

const KEY = "lumen_cart";

export function AddToCart({
  productId,
  productName,
  stock,
  isLoggedIn,
  compact = false,
  qty = 1,
}: {
  productId: string;
  productName: string;
  stock: number;
  isLoggedIn: boolean;
  compact?: boolean;
  qty?: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  function addLocally() {
    try {
      const raw = localStorage.getItem(KEY);
      const cart: { product_id: string; qty: number }[] = raw ? JSON.parse(raw) : [];
      const found = cart.find((c) => c.product_id === productId);
      if (found) found.qty = Math.min(stock, found.qty + qty);
      else cart.push({ product_id: productId, qty: Math.min(stock, qty) });
      localStorage.setItem(KEY, JSON.stringify(cart));
      window.dispatchEvent(new Event("lumen-cart-updated"));
      toast(`${productName} ditambahkan ke keranjang (belum masuk).`);
    } catch {
      toast("Gagal menyimpan keranjang.", "error");
    }
  }

  function onClick() {
    if (stock <= 0) return;
    if (!isLoggedIn) {
      addLocally();
      return;
    }
    setBusy(true);
    startTransition(async () => {
      const res = await addToCart(productId, qty);
      setBusy(false);
      if (res.ok) {
        toast(res.message ?? "Ditambahkan.");
        router.refresh();
      } else {
        toast(res.error ?? "Gagal menambahkan.", "error");
      }
    });
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={pending || busy}
        aria-label={`Tambah ${productName} ke keranjang`}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-xl font-semibold text-white shadow transition hover:scale-105 disabled:opacity-50"
      >
        +
      </button>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={pending || busy || stock <= 0} className="pill-btn w-full">
      {stock <= 0 ? "Stok Habis" : pending || busy ? "Menambahkan…" : "Tambah ke Keranjang"}
    </button>
  );
}
