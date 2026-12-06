import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { ORDER_STATUS_LABEL, paymentLabel, rxLabel } from "@/lib/orderStatus";
import { Badge, SectionTitle } from "@/components/ui/primitives";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { OrderTimeline } from "@/components/domain/OrderTimeline";
import { RealtimeOrderTracker } from "@/components/domain/RealtimeOrderTracker";
import { PaymentPanel } from "@/components/domain/PaymentPanel";
import { CancelOrderButton, ReuploadPrescription } from "@/components/domain/OrderActions";
import { brand } from "@/lib/brand";

export const dynamic = "force-dynamic";

type Order = {
  id: string;
  code: string;
  status: string;
  payment_method: string;
  payment_status: string;
  rx_status: string;
  rx_file_path: string | null;
  rx_reject_reason: string | null;
  payment_proof_path: string | null;
  proof_photo_path: string | null;
  received_by: string | null;
  cancel_reason: string | null;
  fail_reason: string | null;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total: number;
  address_snapshot: Record<string, string>;
  created_at: string;
  customer: { full_name: string; phone: string | null } | null;
  courier: { full_name: string; phone: string | null } | null;
};

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ baru?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { user } = await getSession();
  if (!user) redirect(`/login?next=/pesanan/${id}`);

  const supabase = await createClient();
  const { data: orderData } = await supabase
    .from("orders")
    .select(
      "*, customer:profiles!orders_customer_id_fkey(full_name,phone), courier:profiles!orders_courier_id_fkey(full_name,phone)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!orderData) notFound();
  const order = orderData as unknown as Order;

  const [{ data: items }, { data: events }] = await Promise.all([
    supabase.from("order_items").select("id,name_snapshot,price_snapshot,qty").eq("order_id", id),
    supabase
      .from("order_events")
      .select("id,status,note,actor_role,created_at")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
  ]);

  async function signed(bucket: string, path: string | null) {
    if (!path) return null;
    const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 60);
    return data?.signedUrl ?? null;
  }

  const rxUrl = await signed("prescriptions", order.rx_file_path);
  const proofUrl = await signed("payment-proofs", order.payment_proof_path);
  const deliveryUrl = await signed("delivery-proofs", order.proof_photo_path);

  const canCancel = ["PENDING_PAYMENT", "AWAITING_REVIEW"].includes(order.status);
  const addr = order.address_snapshot ?? {};

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8 md:px-6 md:py-12">
      {sp.baru === "1" && (
        <div className="mb-5 rounded-tile bg-[#d9f2e5] p-4 text-sm text-[#146c47]">
          <strong>Pesanan berhasil dibuat.</strong> Kode <strong>{order.code}</strong>. Lanjutkan pembayaran
          di panel di bawah.
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/pesanan" className="text-xs text-nav-muted underline underline-offset-2">← Semua pesanan</Link>
          <h1 className="display-xl mt-1 text-[clamp(32px,6vw,48px)]">{order.code}</h1>
          <p className="mt-1 text-sm text-nav-muted">Dibuat {formatDateTime(order.created_at)}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <OrderStatusBadge status={order.status} />
          <RealtimeOrderTracker orderId={order.id} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="display-sm text-lg">Timeline pesanan</h2>
              <span className="text-xs text-nav-muted">Status saat ini: {ORDER_STATUS_LABEL[order.status]}</span>
            </div>
            <OrderTimeline events={(events ?? []) as never} />
          </section>

          <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
            <h2 className="display-sm mb-3 text-lg">Rincian produk</h2>
            <div className="divide-y divide-nav-line">
              {(items ?? []).map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <div className="font-medium">{it.name_snapshot}</div>
                    <div className="text-xs text-nav-muted">{formatRupiah(it.price_snapshot)} × {it.qty}</div>
                  </div>
                  <div className="font-semibold tabular-nums">{formatRupiah(it.price_snapshot * it.qty)}</div>
                </div>
              ))}
            </div>
            <dl className="mt-3 space-y-1.5 border-t border-nav-line pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-nav-muted">Subtotal</dt><dd>{formatRupiah(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-nav-muted">Ongkir</dt><dd>{order.shipping_fee === 0 ? "Gratis" : formatRupiah(order.shipping_fee)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between"><dt className="text-nav-muted">Diskon</dt><dd>−{formatRupiah(order.discount)}</dd></div>}
              <div className="flex justify-between border-t border-nav-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatRupiah(order.total)}</dd></div>
            </dl>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
              <h3 className="label-xs mb-2">Alamat pengiriman</h3>
              <p className="text-sm font-semibold">{addr.label} · {addr.recipient}</p>
              <p className="text-sm text-nav-muted">{addr.street}, {addr.district}, {addr.city} {addr.postal_code}</p>
              <p className="text-sm text-nav-muted">{addr.phone}</p>
              {addr.notes && <p className="mt-1 text-xs text-nav-muted">Catatan: {addr.notes}</p>}
            </div>
            <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
              <h3 className="label-xs mb-2">Pembayaran</h3>
              <p className="text-sm font-semibold">{paymentLabel(order.payment_method, order.payment_status)}</p>
              <p className="mt-1 text-sm text-nav-muted">{rxLabel(order.rx_status)}</p>
              {order.courier && (
                <div className="mt-3 border-t border-nav-line pt-3 text-sm">
                  <div className="text-xs text-nav-muted">Kurir</div>
                  <div className="font-semibold">{order.courier.full_name}</div>
                  {order.courier.phone && (
                    <a href={`tel:${order.courier.phone}`} className="text-xs font-semibold underline underline-offset-2">
                      {order.courier.phone}
                    </a>
                  )}
                </div>
              )}
            </div>
          </section>

          {(order.rx_file_path || order.payment_proof_path || order.proof_photo_path) && (
            <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
              <h2 className="display-sm mb-3 text-lg">Berkas</h2>
              <ul className="space-y-2 text-sm">
                {rxUrl && <li><a href={rxUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Lihat resep dokter (tautan 60 detik)</a></li>}
                {proofUrl && <li><a href={proofUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Lihat bukti transfer</a></li>}
                {deliveryUrl && <li><a href={deliveryUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Lihat bukti pengiriman</a></li>}
              </ul>
              {order.received_by && <p className="mt-2 text-sm text-nav-muted">Diterima oleh: {order.received_by}</p>}
              {order.fail_reason && <p className="mt-2 text-sm text-danger">Gagal: {order.fail_reason}</p>}
              {order.cancel_reason && <p className="mt-2 text-sm text-danger">Batal: {order.cancel_reason}</p>}
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <PaymentPanel
            orderId={order.id}
            method={order.payment_method}
            paymentStatus={order.payment_status}
            orderStatus={order.status}
            total={order.total}
          />

          {order.rx_status === "REJECTED" && (
            <div className="rounded-tile bg-[#fbe0da] p-5">
              <h2 className="display-sm text-lg">Resep ditolak</h2>
              <p className="mt-1 text-sm">{order.rx_reject_reason}</p>
              <div className="mt-3">
                <ReuploadPrescription orderId={order.id} userId={user.id} />
              </div>
            </div>
          )}

          {order.rx_status === "PENDING" && (
            <div className="rounded-tile bg-brand-yellow p-5 text-sm">
              <strong>Resep menunggu verifikasi apoteker.</strong> Pesanan akan diproses setelah disetujui.
            </div>
          )}

          {canCancel && (
            <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
              <h2 className="display-sm mb-2 text-lg">Butuh bantuan?</h2>
              <p className="mb-3 text-xs text-nav-muted">
                Pesanan dapat dibatalkan sebelum dikemas. Stok akan dikembalikan otomatis.
              </p>
              <CancelOrderButton orderId={order.id} />
            </div>
          )}

          <div className="rounded-tile bg-card-dark p-5 text-sm text-white">
            <div className="label-xs text-white/50">Bantuan</div>
            <p className="mt-2 text-white/80">Hubungi apotik jika ada kendala pesanan.</p>
            <p className="mt-1 font-semibold">{brand.phone}</p>
            <p className="mt-3 text-[11px] text-white/40">{brand.disclaimer}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
