"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { assignCourierAction, confirmTransferAction, transitionOrderAction } from "@/lib/actions/staff";
import { toast } from "@/components/ui/Toaster";

export type CourierOption = { id: string; full_name: string; active_tasks: number };

export function OrderQueueActions({
  orderId,
  status,
  paymentMethod,
  paymentStatus,
  couriers,
  courierId,
}: {
  orderId: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  couriers: CourierOption[];
  courierId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedCourier, setSelectedCourier] = useState(courierId ?? couriers[0]?.id ?? "");

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) toast(res.error ?? "Gagal.", "error");
      else toast(success);
      router.refresh();
    });
  }

  if (status === "PENDING_PAYMENT") {
    if (paymentMethod === "TRANSFER" && paymentStatus === "PENDING_CONFIRMATION") {
      return (
        <button disabled={pending} className="pill-btn" onClick={() => run(() => confirmTransferAction(orderId), "Transfer dikonfirmasi.")}>
          Konfirmasi Transfer
        </button>
      );
    }
    return (
      <button disabled={pending} className="pill-ghost text-danger" onClick={() => run(() => transitionOrderAction(orderId, "CANCELLED", { reason: "Dibatalkan pegawai" }), "Pesanan dibatalkan.")}>
        Batalkan
      </button>
    );
  }

  if (status === "AWAITING_REVIEW") {
    return (
      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="pill-btn" onClick={() => run(() => transitionOrderAction(orderId, "PROCESSING"), "Pesanan diproses.")}>
          Proses
        </button>
        <button disabled={pending} className="pill-ghost text-danger" onClick={() => run(() => transitionOrderAction(orderId, "CANCELLED", { reason: "Dibatalkan pegawai" }), "Pesanan dibatalkan.")}>
          Batalkan
        </button>
      </div>
    );
  }

  if (status === "PROCESSING") {
    return (
      <button disabled={pending} className="pill-btn" onClick={() => run(() => transitionOrderAction(orderId, "PACKED"), "Pesanan dikemas.")}>
        Tandai Packing
      </button>
    );
  }

  if (status === "PACKED" || status === "DELIVERY_FAILED") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Pilih kurir"
          value={selectedCourier}
          onChange={(e) => setSelectedCourier(e.target.value)}
          className="field max-w-[210px] py-2 text-xs"
        >
          {couriers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.full_name} ({c.active_tasks} tugas)
            </option>
          ))}
        </select>
        <button
          disabled={pending || !selectedCourier}
          className="pill-btn"
          onClick={() => run(() => assignCourierAction(orderId, selectedCourier), "Kurir ditugaskan.")}
        >
          {status === "PACKED" ? "Assign" : "Kirim Ulang"}
        </button>
        {status === "DELIVERY_FAILED" && (
          <button disabled={pending} className="pill-ghost text-danger" onClick={() => run(() => transitionOrderAction(orderId, "CANCELLED", { reason: "Gagal kirim, pesanan dibatalkan" }), "Pesanan dibatalkan.")}>
            Batalkan
          </button>
        )}
      </div>
    );
  }

  return <span className="text-xs text-nav-muted">—</span>;
}
