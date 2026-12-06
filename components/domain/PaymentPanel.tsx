"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { paySimulated, submitTransferProof } from "@/lib/actions/orders";
import { toast } from "@/components/ui/Toaster";
import { brand } from "@/lib/brand";
import { formatRupiah } from "@/lib/money";

export function PaymentPanel({
  orderId,
  method,
  paymentStatus,
  orderStatus,
  total,
}: {
  orderId: string;
  method: string;
  paymentStatus: string;
  orderStatus: string;
  total: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (orderStatus !== "PENDING_PAYMENT" && paymentStatus !== "PENDING_CONFIRMATION") return null;

  if (paymentStatus === "PENDING_CONFIRMATION") {
    return (
      <div className="rounded-tile bg-brand-blue p-5">
        <h2 className="display-sm text-lg">Bukti transfer terkirim</h2>
        <p className="mt-1 text-sm">Menunggu konfirmasi pegawai. Status akan berubah otomatis.</p>
      </div>
    );
  }

  if (method === "COD") {
    return (
      <div className="rounded-tile bg-brand-yellow p-5">
        <h2 className="display-sm text-lg">Pembayaran COD</h2>
        <p className="mt-1 text-sm">Bayar tunai sebesar <strong>{formatRupiah(total)}</strong> saat paket diterima.</p>
      </div>
    );
  }

  if (method === "SIMULATED") {
    return (
      <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h2 className="display-sm text-lg">Pembayaran simulasi</h2>
        <p className="mt-1 text-sm text-nav-muted">
          Halaman pembayaran tiruan. Tidak ada uang nyata yang diproses.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            disabled={pending}
            className="pill-btn"
            onClick={() =>
              startTransition(async () => {
                const r = await paySimulated(orderId, true);
                if (!r.ok) toast(r.error ?? "Gagal.", "error");
                else toast("Pembayaran berhasil.");
                router.refresh();
              })
            }
          >
            Simulasikan Pembayaran Berhasil
          </button>
          <button
            disabled={pending}
            className="pill-ghost"
            onClick={() =>
              startTransition(async () => {
                const r = await paySimulated(orderId, false);
                if (!r.ok) toast(r.error ?? "Gagal.", "error");
                else toast("Pembayaran disimulasikan gagal.", "error");
                router.refresh();
              })
            }
          >
            Simulasikan Gagal
          </button>
        </div>
      </div>
    );
  }

  async function uploadProof(file: File) {
    if (file.size > 3 * 1024 * 1024) return toast("Ukuran bukti maksimal 3 MB.", "error");
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type))
      return toast("Format bukti harus JPG, PNG, WEBP, atau PDF.", "error");
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "bin";
      const path = `${orderId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("payment-proofs").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      const res = await submitTransferProof(orderId, path);
      if (!res.ok) throw new Error(res.error);
      toast("Bukti transfer dikirim. Menunggu konfirmasi.");
      router.refresh();
    } catch {
      toast("Gagal mengunggah bukti transfer.", "error");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
      <h2 className="display-sm text-lg">Transfer manual</h2>
      <p className="mt-1 text-sm text-nav-muted">Transfer ke rekening demo berikut, lalu unggah buktinya.</p>
      <div className="mt-3 rounded-2xl bg-black/5 p-4 text-sm">
        <div className="font-semibold">{brand.bank.name}</div>
        <div className="font-mono text-lg tracking-wide">{brand.bank.account}</div>
        <div className="text-xs text-nav-muted">a.n. {brand.bank.holder}</div>
        <div className="mt-2 font-semibold">Nominal: {formatRupiah(total)}</div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) uploadProof(f);
        }}
      />
      <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="pill-btn mt-4">
        {uploading ? "Mengunggah…" : "Unggah Bukti Transfer"}
      </button>
    </div>
  );
}
