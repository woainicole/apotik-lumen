import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { whatsAppLink } from "@/lib/phone";
import { ORDER_STATUS_LABEL } from "@/lib/orderStatus";
import { Badge } from "@/components/ui/primitives";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { OrderTimeline } from "@/components/domain/OrderTimeline";
import { CourierActions } from "@/components/kurir/CourierActions";
import { RealtimeRefresh } from "@/components/staff/RealtimeRefresh";

export const dynamic = "force-dynamic";

type Order = {
  id: string;
  code: string;
  status: string;
  payment_method: string;
  payment_status: string;
  total: number;
  shipping_fee: number;
  subtotal: number;
  address_snapshot: Record<string, string>;
  created_at: string;
  received_by: string | null;
  proof_photo_path: string | null;
  fail_reason: string | null;
  customer: { full_name: string; phone: string | null } | null;
};

export default async function CourierTaskDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getSession();
  if (!user) redirect("/login?next=/kurir");

  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id,code,status,payment_method,payment_status,total,shipping_fee,subtotal,address_snapshot,created_at,received_by,proof_photo_path,fail_reason,customer:profiles!orders_customer_id_fkey(full_name,phone)"
    )
    .eq("id", id)
    .eq("courier_id", user.id)
    .maybeSingle();

  if (!data) notFound();
  const order = data as unknown as Order;
  const addr = order.address_snapshot ?? {};
  // Nomor penerima: utamakan nomor di alamat pengiriman, lalu nomor profil customer.
  const phone = (addr.phone || order.customer?.phone || "").trim();
  const waLink = whatsAppLink(
    phone,
    `Halo, saya kurir Apotik Lumen yang mengantar pesanan ${order.code}. Saya sedang menuju alamat Anda.`
  );

  const [{ data: items }, { data: events }] = await Promise.all([
    supabase.from("order_items").select("id,name_snapshot,price_snapshot,qty").eq("order_id", id),
    supabase.from("order_events").select("id,status,note,actor_role,created_at").eq("order_id", id).order("created_at", { ascending: false }),
  ]);

  let proofUrl: string | null = null;
  if (order.proof_photo_path) {
    const { data: signed } = await supabase.storage.from("delivery-proofs").createSignedUrl(order.proof_photo_path, 120);
    proofUrl = signed?.signedUrl ?? null;
  }

  const mapsQuery = encodeURIComponent(
    [addr.street, addr.district, addr.city, addr.postal_code].filter(Boolean).join(", ")
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <RealtimeRefresh tables={["orders", "order_events"]} />

      <div>
        <Link href="/kurir" className="text-xs text-nav-muted underline underline-offset-2">← Semua tugas</Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h2 className="display-sm text-2xl">{order.code}</h2>
          <OrderStatusBadge status={order.status} />
          {order.payment_method === "COD" && <Badge tone="warn">COD</Badge>}
        </div>
        <p className="text-xs text-nav-muted">Dibuat {formatDateTime(order.created_at)}</p>
      </div>

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <div className="label-xs mb-1">Alamat pengiriman</div>
        <p className="text-lg font-semibold">{addr.recipient || order.customer?.full_name || "Penerima"}</p>
        <p className="text-sm text-nav-muted">
          {addr.street}
          {addr.district ? `, ${addr.district}` : ""}
          {addr.city ? `, ${addr.city}` : ""} {addr.postal_code}
        </p>
        {addr.notes && <p className="mt-1 text-sm">Catatan: {addr.notes}</p>}

        <div className="mt-4 rounded-2xl bg-card-cream p-3">
          <div className="label-xs">Nomor telepon penerima</div>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">{phone || "Nomor belum tersedia"}</p>
          {order.customer?.full_name && (
            <p className="text-xs text-nav-muted">Akun customer: {order.customer.full_name}</p>
          )}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {waLink ? (
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="pill-btn flex min-h-[44px] items-center justify-center py-2.5"
            >
              Chat WhatsApp penerima ↗
            </a>
          ) : (
            <span
              aria-disabled="true"
              className="pill-btn flex min-h-[44px] cursor-not-allowed items-center justify-center py-2.5 opacity-50"
            >
              WhatsApp tidak tersedia
            </span>
          )}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
            target="_blank"
            rel="noreferrer"
            className="pill-ghost flex min-h-[44px] items-center justify-center py-2.5"
          >
            Buka Google Maps ↗
          </a>
        </div>
      </section>

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h3 className="display-sm mb-3 text-lg">Isi paket</h3>
        <div className="scroll-x">
          <table className="data-table">
            <thead><tr><th>Produk</th><th>Qty</th><th className="text-right">Subtotal</th></tr></thead>
            <tbody>
              {(items ?? []).map((it) => (
                <tr key={it.id}>
                  <td>{it.name_snapshot}</td>
                  <td className="tabular-nums">{it.qty}</td>
                  <td className="text-right tabular-nums">{formatRupiah(it.price_snapshot * it.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="mt-3 ml-auto max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-nav-muted">Subtotal</dt><dd>{formatRupiah(order.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-nav-muted">Ongkir</dt><dd>{order.shipping_fee === 0 ? "Gratis" : formatRupiah(order.shipping_fee)}</dd></div>
          <div className="flex justify-between border-t border-nav-rule pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatRupiah(order.total)}</dd></div>
        </dl>
        {order.payment_method === "COD" && order.payment_status !== "PAID" && (
          <p className="mt-3 rounded-2xl bg-brand-yellow p-3 text-sm">
            Tagih tunai <strong>{formatRupiah(order.total)}</strong> saat menyerahkan paket.
          </p>
        )}
      </section>

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h3 className="display-sm mb-3 text-lg">Aksi tugas</h3>
        <p className="mb-3 text-xs text-nav-muted">Status saat ini: {ORDER_STATUS_LABEL[order.status] ?? order.status}</p>
        <CourierActions
          orderId={order.id}
          status={order.status}
          paymentMethod={order.payment_method}
          total={order.total}
        />
      </section>

      {(order.received_by || order.fail_reason || proofUrl) && (
        <section className="rounded-tile bg-card-cream p-5">
          <h3 className="display-sm mb-2 text-lg">Bukti pengiriman</h3>
          {order.received_by && <p className="text-sm">Diterima oleh: <strong>{order.received_by}</strong></p>}
          {order.fail_reason && <p className="text-sm text-danger">Gagal: {order.fail_reason}</p>}
          {proofUrl && (
            <a href={proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm underline underline-offset-2">
              Lihat foto bukti kirim ↗
            </a>
          )}
        </section>
      )}

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h3 className="display-sm mb-3 text-lg">Timeline</h3>
        <OrderTimeline events={(events ?? []) as never} />
      </section>
    </div>
  );
}
