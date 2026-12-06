import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { OrderQueueActions } from "@/components/staff/OrderQueueActions";
import { RealtimeRefresh } from "@/components/staff/RealtimeRefresh";
import { EmptyState } from "@/components/ui/primitives";
import { ORDER_STATUS_LABEL } from "@/lib/orderStatus";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Antrean Pesanan" };

const FILTERS = [
  "", "PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED", "PICKED_UP", "ON_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "CANCELLED",
];

export default async function StaffOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; focus?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select(
      "id,code,status,payment_method,payment_status,rx_status,total,created_at,courier_id,customer:profiles!orders_customer_id_fkey(full_name),courier:profiles!orders_courier_id_fkey(full_name)"
    )
    .order("created_at", { ascending: false })
    .limit(120);
  if (sp.status) query = query.eq("status", sp.status);
  if (sp.q) query = query.ilike("code", `%${sp.q}%`);

  const [{ data: orders }, { data: couriers }, { data: activeAssignments }] = await Promise.all([
    query,
    supabase.from("profiles").select("id,full_name").eq("role", "KURIR").eq("is_active", true).order("full_name"),
    supabase
      .from("orders")
      .select("courier_id")
      .in("status", ["ASSIGNED", "PICKED_UP", "ON_DELIVERY"])
      .not("courier_id", "is", null),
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

  return (
    <div>
      <RealtimeRefresh tables={["orders", "order_events"]} />

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <div className="min-w-[220px] flex-1">
          <label htmlFor="q" className="field-label">Cari kode pesanan</label>
          <input id="q" name="q" defaultValue={sp.q ?? ""} className="field" placeholder="LMN-…" />
        </div>
        <button className="pill-btn h-[46px]">Cari</button>
        <Link href="/pegawai/pesanan" className="pill-ghost h-[46px]">Reset</Link>
      </form>

      <nav className="scroll-x mb-5 flex gap-2" aria-label="Filter status">
        {FILTERS.map((s) => (
          <Link
            key={s || "all"}
            href={s ? `/pegawai/pesanan?status=${s}` : "/pegawai/pesanan"}
            className={cn(
              "shrink-0 rounded-full border border-nav-rule px-3 py-1.5 text-xs font-semibold",
              (sp.status ?? "") === s ? "bg-ink text-white" : "bg-white"
            )}
          >
            {s ? ORDER_STATUS_LABEL[s] : "Semua"}
          </Link>
        ))}
      </nav>

      {(orders ?? []).length === 0 ? (
        <EmptyState title="Tidak ada pesanan" description="Belum ada pesanan yang cocok dengan filter ini." />
      ) : (
        <div className="scroll-x rounded-tile bg-white shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <table className="data-table min-w-[980px]">
            <thead>
              <tr>
                <th>Kode</th><th>Customer</th><th>Status</th><th>Bayar</th><th>Resep</th><th>Total</th><th>Kurir</th><th>Waktu</th><th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {(orders ?? []).map((o) => (
                <tr key={o.id} className={sp.focus === o.id ? "bg-brand-yellow/40" : undefined}>
                  <td>
                    <Link href={`/pegawai/pesanan/${o.id}`} className="font-mono text-xs font-semibold underline underline-offset-2">
                      {o.code}
                    </Link>
                  </td>
                  <td>{(o.customer as { full_name?: string } | null)?.full_name ?? "—"}</td>
                  <td><OrderStatusBadge status={o.status} /></td>
                  <td className="text-xs">
                    <div>{o.payment_method}</div>
                    <div className={o.payment_status === "PAID" ? "text-ok" : o.payment_status === "PENDING_CONFIRMATION" ? "text-danger" : "text-nav-muted"}>
                      {o.payment_status}
                    </div>
                  </td>
                  <td className="text-xs">{o.rx_status === "PENDING" ? <span className="font-semibold text-danger">PENDING</span> : o.rx_status}</td>
                  <td className="tabular-nums">{formatRupiah(o.total)}</td>
                  <td className="text-xs">{(o.courier as { full_name?: string } | null)?.full_name ?? "—"}</td>
                  <td className="whitespace-nowrap text-xs text-nav-muted">{formatDateTime(o.created_at)}</td>
                  <td>
                    <OrderQueueActions
                      orderId={o.id}
                      status={o.status}
                      paymentMethod={o.payment_method}
                      paymentStatus={o.payment_status}
                      couriers={courierOptions}
                      courierId={o.courier_id}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
