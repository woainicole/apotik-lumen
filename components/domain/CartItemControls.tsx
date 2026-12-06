"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeCartItem, updateCartQty } from "@/lib/actions/cart";
import { toast } from "@/components/ui/Toaster";

export function CartItemControls({ productId, qty, stock }: { productId: string; qty: number; stock: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function change(next: number) {
    startTransition(async () => {
      const res = await updateCartQty(productId, next);
      if (!res.ok) toast(res.error ?? "Gagal memperbarui.", "error");
      router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      await removeCartItem(productId);
      toast("Produk dihapus dari keranjang.");
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1 rounded-full border border-nav-rule bg-white p-1">
        <button
          type="button"
          disabled={pending || qty <= 1}
          onClick={() => change(qty - 1)}
          className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 disabled:opacity-30"
          aria-label="Kurangi jumlah"
        >
          −
        </button>
        <span className="w-8 text-center text-sm font-semibold tabular-nums">{qty}</span>
        <button
          type="button"
          disabled={pending || qty >= stock}
          onClick={() => change(qty + 1)}
          className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 disabled:opacity-30"
          aria-label="Tambah jumlah"
        >
          +
        </button>
      </div>
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        className="text-xs font-semibold text-danger underline underline-offset-2 disabled:opacity-50"
      >
        Hapus
      </button>
    </div>
  );
}
