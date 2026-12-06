"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { transitionOrderAction } from "@/lib/actions/staff";
import { toast } from "@/components/ui/Toaster";

export function CourierActions({
  orderId,
  status,
  paymentMethod,
  total,
}: {
  orderId: string;
  status: string;
  paymentMethod: string;
  total: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"none" | "deliver" | "fail">("none");
  const [receivedBy, setReceivedBy] = useState("");
  const [failReason, setFailReason] = useState("");
  const [uploading, setUploading] = useState(false);
  const [proofPath, setProofPath] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function go(to: string, payload: Record<string, unknown> = {}) {
    startTransition(async () => {
      const res = await transitionOrderAction(orderId, to, payload);
      if (!res.ok) return toast(res.error ?? "Gagal memperbarui status.", "error");
      toast("Status tugas diperbarui.");
      router.refresh();
    });
  }

  async function uploadProof(file: File) {
    if (file.size > 3 * 1024 * 1024) return toast("Ukuran bukti maksimal 3 MB.", "error");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return toast("Format bukti harus JPG, PNG, atau WEBP.", "error");
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${orderId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("delivery-proofs").upload(path, file, { contentType: file.type });
      if (error) throw error;
      setProofPath(path);
      toast("Bukti kirim terunggah.");
    } catch {
      toast("Gagal mengunggah bukti kirim.", "error");
    } finally {
      setUploading(false);
    }
  }

  if (status === "ASSIGNED") {
    return (
      <button type="button" disabled={pending} className="pill-btn w-full py-3" onClick={() => go("PICKED_UP")}>
        {pending ? "Memproses…" : "Ambil Paket"}
      </button>
    );
  }

  if (status === "PICKED_UP") {
    return (
      <button type="button" disabled={pending} className="pill-btn w-full py-3" onClick={() => go("ON_DELIVERY")}>
        {pending ? "Memproses…" : "Mulai Antar"}
      </button>
    );
  }

  if (status !== "ON_DELIVERY") {
    return <p className="text-sm text-nav-muted">Tidak ada aksi untuk status ini.</p>;
  }

  return (
    <div className="space-y-3">
      {mode === "none" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className="pill-btn w-full py-3" onClick={() => setMode("deliver")}>Selesai Antar</button>
          <button type="button" className="pill-ghost w-full py-3 text-danger" onClick={() => setMode("fail")}>Gagal Antar</button>
        </div>
      )}

      {mode === "deliver" && (
        <div className="space-y-2">
          <div>
            <label htmlFor="received_by" className="field-label">Nama penerima</label>
            <input id="received_by" className="field" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} placeholder="Nama orang yang menerima" />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadProof(f);
            }}
          />
          <button type="button" className="pill-ghost w-full" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? "Mengunggah…" : proofPath ? "Ganti bukti kirim" : "Unggah bukti kirim (opsional)"}
          </button>
          {proofPath && <p className="text-xs font-semibold text-ok">✓ Bukti kirim siap</p>}
          {paymentMethod === "COD" && (
            <p className="rounded-2xl bg-brand-yellow p-3 text-sm">
              Tagih tunai <strong>Rp {total.toLocaleString("id-ID")}</strong> kepada penerima.
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={pending || !receivedBy.trim() || uploading}
              className="pill-btn w-full py-2.5"
              onClick={() => go("DELIVERED", { received_by: receivedBy, proof_photo_path: proofPath ?? "" })}
            >
              {pending ? "Memproses…" : "Konfirmasi Diterima"}
            </button>
            <button type="button" className="pill-ghost w-full py-2.5" onClick={() => setMode("none")}>Batal</button>
          </div>
        </div>
      )}

      {mode === "fail" && (
        <div className="space-y-2">
          <div>
            <label htmlFor="fail_reason" className="field-label">Alasan gagal</label>
            <input id="fail_reason" className="field" value={failReason} onChange={(e) => setFailReason(e.target.value)} placeholder="Rumah kosong / alamat tidak ditemukan" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={pending || !failReason.trim()}
              className="pill-btn w-full py-2.5"
              onClick={() => go("DELIVERY_FAILED", { fail_reason: failReason, note: failReason })}
            >
              {pending ? "Memproses…" : "Tandai Gagal"}
            </button>
            <button type="button" className="pill-ghost w-full py-2.5" onClick={() => setMode("none")}>Batal</button>
          </div>
        </div>
      )}
    </div>
  );
}
