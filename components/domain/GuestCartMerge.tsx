"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { mergeGuestCart } from "@/lib/actions/cart";

export function GuestCartMerge({ userId }: { userId: string }) {
  const router = useRouter();
  useEffect(() => {
    const raw = localStorage.getItem("lumen_cart");
    if (!raw) return;
    let items: { product_id: string; qty: number }[] = [];
    try {
      items = JSON.parse(raw);
    } catch {
      localStorage.removeItem("lumen_cart");
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      localStorage.removeItem("lumen_cart");
      return;
    }
    mergeGuestCart(items).then((res) => {
      if (res.ok) {
        localStorage.removeItem("lumen_cart");
        router.refresh();
      }
    });
  }, [userId, router]);

  return null;
}
