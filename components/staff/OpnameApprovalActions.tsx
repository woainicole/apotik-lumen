"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { approveOpnameAction, rejectOpnameAction } from "@/lib/actions/opname";
import { toast } from "@/components/ui/Toaster";

export function OpnameApprovalActions({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          className="pill-btn"
          onClick={() =>
            startTransition(async () => {
              const res = await approveOpnameAction(sessionId);
              if (!res.ok) toast(res.error ?? "Gagal approve.", "error");
              else toast("Opname disetujui, stok diperbarui.");
              router.refresh();
            })
          }
        >
          Setujui
        </button>
        <button type="button" disabled={pending} className="pill-ghost text-danger" onClick={() => setRejecting((v) => !v)}>
          Tolak
        </button>
      </div>
      {rejecting && (
        <div className="rounded-2xl border border-nav-rule bg-white p-3">
          <label htmlFor={`reject-${sessionId}`} className="field-label">Alasan penolakan</label>
          <input
            id={`reject-${sessionId}`}
            className="field"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: selisih perlu dihitung ulang"
          />
          <button
            type="button"
            disabled={pending || !reason.trim()}
            className="pill-btn mt-2 w-full py-2 text-xs"
            onClick={() =>
              startTransition(async () => {
                const res = await rejectOpnameAction(sessionId, reason);
                if (!res.ok) toast(res.error ?? "Gagal menolak.", "error");
                else toast("Opname ditolak, stok tidak diubah.");
                setRejecting(false);
                setReason("");
                router.refresh();
              })
            }
          >
            Kirim penolakan
          </button>
        </div>
      )}
    </div>
  );
}
