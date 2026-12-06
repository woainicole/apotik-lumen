"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cancelOrder, reuploadPrescription } from "@/lib/actions/orders";
import { toast } from "@/components/ui/Toaster";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="pill-ghost text-danger"
      onClick={() => {
        if (!window.confirm("Batalkan pesanan ini? Stok akan dikembalikan.")) return;
        startTransition(async () => {
          const r = await cancelOrder(orderId);
          if (!r.ok) toast(r.error ?? "Gagal membatalkan.", "error");
          else toast("Pesanan dibatalkan.");
          router.refresh();
        });
      }}
    >
      {pending ? "Membatalkan…" : "Batalkan pesanan"}
    </button>
  );
}

export function ReuploadPrescription({ orderId, userId }: { orderId: string; userId: string }) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    if (file.size > 3 * 1024 * 1024) return toast("Ukuran resep maksimal 3 MB.", "error");
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type))
      return toast("Format resep harus JPG, PNG, WEBP, atau PDF.", "error");
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "bin";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("prescriptions").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const res = await reuploadPrescription(orderId, path);
      if (!res.ok) throw new Error(res.error);
      toast("Resep diunggah ulang, menunggu verifikasi.");
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : "";
      toast(
        msg
          ? `Gagal mengunggah resep: ${msg}`
          : "Gagal mengunggah resep. Periksa koneksi Anda lalu coba lagi.",
        "error"
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
        }}
      />
      <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="pill-btn">
        {uploading ? "Mengunggah…" : "Unggah Ulang Resep"}
      </button>
    </>
  );
}
