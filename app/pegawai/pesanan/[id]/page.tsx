import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { ORDER_STATUS_LABEL, paymentLabel, rxLabel } from "@/lib/orderStatus";
import { Badge } from "@/components/ui/primitives";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { OrderTimeline } from "@/components/domain/OrderTimeline";
import { OrderQueueActions } from "@/components/staff/OrderQueueActions";
import { AdminOverride } from "@/components/staff/AdminOverride";
import { PrintButton } from "@/components/staff/PrintButton";
import { RealtimeRefresh } from "@/components/staff/RealtimeRefresh";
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
  courier_id: string | null;
  customer: { full_name: string; phone: string | null } | null;
  courier: { full_name: string; phone: string | null } | null;
};

export default async function StaffOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await getSession();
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

  const [{ data: items }, { data: events }, { data: couriers }, { data: activeAssignments }] = await Promise.all([
    supabase.from("order_items").select("id,name_snapshot,price_snapshot,qty,allocations").eq("order_id", id),
    supabase.from("order_events").select("id,status,note,actor_role,created_at").eq("order_id", id).order("created_at", { ascending: false }),
    supabase.from("profiles").select("id,full_name").eq("role", "KURIR").eq("is_active", true).order("full_name"),
    supabase.from("orders").select("courier_id").in("status", ["ASSIGNED", "PICKED_UP", "ON_DELIVERY"]).not("courier_id", "is", null),
  ]);

  const taskCount: Record<string, number> = {};
  for (const a of activeAssignments ?? []) {
    if (a.courier_id) taskCount[a.courier_id] = (taskCount[a.courier_id] ?? 0) + 1;
  }
  const courierOptions = (couriers ?? []).map((c) => ({
    id: c.id,
    full_name: c.full_name,
    active_tasks: taskCount[c.id] ?? 0,
  }));

  async function signed(bucket: string, path: string | null) {
    if (!path) return null;
    const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 60);
    return data?.signedUrl ?? null;
  }
  const rxUrl = await signed("prescriptions", order.rx_file_path);
  const proofUrl = await signed("payment-proofs", order.payment_proof_path);
  const deliveryUrl = await signed("delivery-proofs", order.proof_photo_path);
  const addr = order.address_snapshot ?? {};

  return (
    <div>
      <RealtimeRefresh tables={["orders", "order_events"]} />

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 no-print">
        <div>
          <Link href="/pegawai/pesanan" className="text-xs text-nav-muted underline underline-offset-2">← Antrean pesanan</Link>
          <h2 className="display-sm mt-1 text-2xl">{order.code}</h2>
          <p className="text-xs text-nav-muted">Dibuat {formatDateTime(order.created_at)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PrintButton label="Cetak Pesanan" />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)] print-page">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="display-sm text-lg">Rincian pesanan</h3>
              <span className="text-xs text-nav-muted">{brand.name}</span>
            </div>
            <div className="mb-4 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <div className="label-xs">Customer</div>
                <div className="font-semibold">{order.customer?.full_name ?? "—"}</div>
                <div className="text-nav-muted">{order.customer?.phone ?? "—"}</div>
              </div>
              <div>
                <div className="label-xs">Alamat kirim</div>
                <div className="font-medium">{addr.recipient}</div>
                <div className="text-nav-muted">{addr.street}, {addr.district}, {addr.city} {addr.postal_code}</div>
                <div className="text-nav-muted">{addr.phone}</div>
                {addr.notes && <div className="text-xs text-nav-muted">Catatan: {addr.notes}</div>}
              </div>
            </div>

            <div className="scroll-x">
              <table className="data-table">
                <thead><tr><th>Produk</th><th>Harga</th><th>Qty</th><th>Subtotal</th></tr></thead>
                <tbody>
                  {(items ?? []).map((it) => (
                    <tr key={it.id}>
                      <td>{it.name_snapshot}</td>
                      <td className="tabular-nums">{formatRupiah(it.price_snapshot)}</td>
                      <td className="tabular-nums">{it.qty}</td>
                      <td className="tabular-nums">{formatRupiah(it.price_snapshot * it.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="mt-4 ml-auto max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-nav-muted">Subtotal</dt><dd>{formatRupiah(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-nav-muted">Ongkir</dt><dd>{order.shipping_fee === 0 ? "Gratis" : formatRupiah(order.shipping_fee)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between"><dt className="text-nav-muted">Diskon</dt><dd>−{formatRupiah(order.discount)}</dd></div>}
              <div className="flex justify-between border-t border-nav-rule pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatRupiah(order.total)}</dd></div>
            </dl>
            <p className="mt-3 text-[11px] text-nav-muted">{brand.disclaimer}</p>
          </section>

          <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)] no-print">
            <h3 className="display-sm mb-3 text-lg">Timeline</h3>
            <OrderTimeline events={(events ?? []) as never} />
          </section>
        </div>

        <aside className="space-y-4 no-print">
          <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
            <h3 className="display-sm mb-3 text-lg">Aksi</h3>
            <OrderQueueActions
              orderId={order.id}
              status={order.status}
              paymentMethod={order.payment_method}
              paymentStatus={order.payment_status}
              couriers={courierOptions}
              courierId={order.courier_id}
            />
            <p className="mt-3 text-xs text-nav-muted">Status saat ini: {ORDER_STATUS_LABEL[order.status]}</p>
          </section>

          <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
            <h3 className="display-sm mb-2 text-lg">Pembayaran & resep</h3>
            <div className="space-y-1 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-nav-muted">Metode</span>
                <span className="font-medium">{paymentLabel(order.payment_method, order.payment_status)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-nav-muted">Resep</span>
                <Badge tone={order.rx_status === "APPROVED" ? "ok" : order.rx_status === "REJECTED" ? "danger" : "warn"}>
                  {rxLabel(order.rx_status)}
                </Badge>
              </div>
              {order.courier && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-nav-muted">Kurir</span>
                  <span className="font-medium">{order.courier.full_name}</span>
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-col gap-1.5 border-t border-nav-line pt-3 text-sm">
              {rxUrl && <a href={rxUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Lihat resep (60 dtk)</a>}
              {proofUrl && <a href={proofUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Lihat bukti transfer (60 dtk)</a>}
              {deliveryUrl && <a href={deliveryUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Lihat bukti kirim (60 dtk)</a>}
              {!rxUrl && !proofUrl && !deliveryUrl && <span className="text-xs text-nav-muted">Tidak ada berkas.</span>}
            </div>
            {order.rx_reject_reason && <p className="mt-2 text-xs text-danger">Resep ditolak: {order.rx_reject_reason}</p>}
            {order.fail_reason && <p className="mt-2 text-xs text-danger">Gagal kirim: {order.fail_reason}</p>}
            {order.cancel_reason && <p className="mt-2 text-xs text-danger">Batal: {order.cancel_reason}</p>}
            {order.received_by && <p className="mt-2 text-xs text-nav-muted">Diterima oleh: {order.received_by}</p>}
          </section>

          {profile?.role === "ADMIN" && <AdminOverride orderId={order.id} current={order.status} />}
        </aside>
      </div>
    </div>
  );
}
