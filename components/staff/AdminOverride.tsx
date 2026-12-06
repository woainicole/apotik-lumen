"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { overrideStatusAction } from "@/lib/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { ORDER_STATUS_LABEL } from "@/lib/orderStatus";

const ALL = Object.keys(ORDER_STATUS_LABEL);

export function AdminOverride({ orderId, current }: { orderId: string; current: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [to, setTo] = useState(current);
  const [reason, setReason] = useState("");

  return (
    <div className="rounded-tile border border-dashed border-nav-rule bg-white p-4">
      <h3 className="display-sm text-base">Override status (admin)</h3>
      <p className="mt-1 text-xs text-nav-muted">
        Gunakan hanya untuk koreksi darurat. Alasan wajib diisi dan tercatat di audit log.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
        <select className="field" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Status tujuan">
          {ALL.map((s) => (
            <option key={s} value={s}>{ORDER_STATUS_LABEL[s]}</option>
          ))}
        </select>
        <input
          className="field"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Alasan override"
          aria-label="Alasan override"
        />
        <button
          type="button"
          disabled={pending || !reason.trim() || to === current}
          className="pill-btn"
          onClick={() =>
            startTransition(async () => {
              const res = await overrideStatusAction(orderId, to, reason);
              if (!res.ok) toast(res.error ?? "Gagal override.", "error");
              else toast("Status pesanan di-override.");
              setReason("");
              router.refresh();
            })
          }
        >
          {pending ? "Menyimpan…" : "Terapkan"}
        </button>
      </div>
    </div>
  );
}
