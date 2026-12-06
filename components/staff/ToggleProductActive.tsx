"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleProductActive } from "@/lib/actions/products";
import { toast } from "@/components/ui/Toaster";

export function ToggleProductActive({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleProductActive(id, !active);
          if (!res.ok) toast(res.error ?? "Gagal.", "error");
          else toast(active ? "Produk dinonaktifkan." : "Produk diaktifkan.");
          router.refresh();
        })
      }
      className="text-xs font-semibold underline underline-offset-2 disabled:opacity-50"
    >
      {active ? "Nonaktifkan" : "Aktifkan"}
    </button>
  );
}
