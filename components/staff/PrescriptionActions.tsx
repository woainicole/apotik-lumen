"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewPrescriptionAction } from "@/lib/actions/staff";
import { toast } from "@/components/ui/Toaster";

export function PrescriptionActions({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  function run(approve: boolean, note?: string) {
    startTransition(async () => {
      const res = await reviewPrescriptionAction(orderId, approve, note);
      if (!res.ok) toast(res.error ?? "Gagal memproses resep.", "error");
      else toast(approve ? "Resep disetujui." : "Resep ditolak.");
      setRejecting(false);
      setReason("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} className="pill-btn" onClick={() => run(true)}>
          Setujui Resep
        </button>
        <button
          type="button"
          disabled={pending}
          className="pill-ghost text-danger"
          onClick={() => setRejecting((v) => !v)}
        >
          Tolak
        </button>
      </div>
      {rejecting && (
        <div className="rounded-2xl border border-nav-rule bg-white p-3">
          <label htmlFor={`reason-${orderId}`} className="field-label">Alasan penolakan</label>
          <textarea
            id={`reason-${orderId}`}
            className="field min-h-[72px]"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: resep tidak terbaca / bukan untuk obat ini"
          />
          <button
            type="button"
            disabled={pending || !reason.trim()}
            className="pill-btn mt-2 w-full py-2 text-xs"
            onClick={() => run(false, reason)}
          >
            Kirim penolakan
          </button>
        </div>
      )}
    </div>
  );
}
