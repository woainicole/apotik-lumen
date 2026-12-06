export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu Pembayaran",
  AWAITING_REVIEW: "Menunggu Verifikasi",
  PROCESSING: "Diproses",
  PACKED: "Dikemas",
  ASSIGNED: "Ditugaskan ke Kurir",
  PICKED_UP: "Diambil Kurir",
  ON_DELIVERY: "Sedang Diantar",
  DELIVERED: "Diterima",
  DELIVERY_FAILED: "Pengiriman Gagal",
  CANCELLED: "Dibatalkan",
};

export type OrderStatus = keyof typeof ORDER_STATUS_LABEL;

export function statusTone(status: string): "neutral" | "ok" | "warn" | "danger" | "info" | "dark" {
  if (status === "DELIVERED") return "ok";
  if (status === "CANCELLED" || status === "DELIVERY_FAILED") return "danger";
  if (status === "PENDING_PAYMENT") return "warn";
  if (status === "AWAITING_REVIEW" || status === "PROCESSING" || status === "PACKED") return "info";
  if (status === "ASSIGNED" || status === "PICKED_UP" || status === "ON_DELIVERY") return "dark";
  return "neutral";
}

export function paymentLabel(method: string, status: string) {
  const m: Record<string, string> = { SIMULATED: "Bayar Demo", COD: "COD", TRANSFER: "Transfer Manual" };
  const s: Record<string, string> = {
    UNPAID: "Belum dibayar",
    PENDING_CONFIRMATION: "Menunggu konfirmasi",
    PAID: "Lunas",
    REFUNDED: "Dikembalikan",
  };
  return `${m[method] ?? method} · ${s[status] ?? status}`;
}

export function rxLabel(status: string) {
  const m: Record<string, string> = {
    NOT_REQUIRED: "Tanpa resep",
    PENDING: "Resep menunggu verifikasi",
    APPROVED: "Resep disetujui",
    REJECTED: "Resep ditolak",
  };
  return m[status] ?? status;
}
