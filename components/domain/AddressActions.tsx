"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAddress, setDefaultAddress } from "@/lib/actions/address";
import { toast } from "@/components/ui/Toaster";

export function AddressActions({ id, isDefault }: { id: string; isDefault: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-3 text-xs">
      {!isDefault && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await setDefaultAddress(id);
              if (!r.ok) toast(r.error ?? "Gagal.", "error");
              else toast("Alamat utama diperbarui.");
              router.refresh();
            })
          }
          className="font-semibold underline underline-offset-2 disabled:opacity-50"
        >
          Jadikan utama
        </button>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Hapus alamat ini? Tindakan ini tidak bisa dibatalkan.")) return;
          startTransition(async () => {
            const r = await deleteAddress(id);
            if (!r.ok) toast(r.error ?? "Gagal menghapus alamat. Coba lagi.", "error");
            else toast("Alamat dihapus.");
            router.refresh();
          });
        }}
        className="font-semibold text-danger underline underline-offset-2 disabled:opacity-50"
      >
        Hapus
      </button>
    </div>
  );
}
