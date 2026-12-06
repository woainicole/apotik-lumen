import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, isoDate, timeAgo, todayIso } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { ORDER_STATUS_LABEL } from "@/lib/orderStatus";
import { StatCard, SectionTitle, Badge } from "@/components/ui/primitives";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { PopularTable, type PopularRow } from "@/components/staff/PopularTable";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard Admin" };

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

const STATUS_BAR_ORDER = [
  "PENDING_PAYMENT",
  "AWAITING_REVIEW",
  "PROCESSING",
  "PACKED",
  "ASSIGNED",
  "PICKED_UP",
  "ON_DELIVERY",
  "DELIVERED",
  "DELIVERY_FAILED",
  "CANCELLED",
] as const;

export default async function AdminDashboard() {
  const supabase = await createClient();
  const today = todayIso();
  const from30 = daysAgo(29);
  const since30Iso = new Date(Date.now() - 29 * 86400000).toISOString();

  const [
    { count: customers },
    { count: newCustomers30 },
    { count: couriers },
    { count: staff },
    { count: admins },
    { count: ordersToday },
    { count: pendingOpname },
    { count: transferPending },
    { count: rxPending },
    { count: awaitingReview },
    { data: sales },
    { data: stockRows },
    { data: statusRows30 },
    { data: courierPerf },
    { data: popular7 },
    { data: popular30 },
    { data: popular90 },
    { data: recentOrders },
    { data: auditRows },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "CUSTOMER"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "CUSTOMER").gte("created_at", since30Iso),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "KURIR"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "PEGAWAI"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "ADMIN"),
    supabase.from("orders").select("*", { count: "exact", head: true }).gte("created_at", new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
    supabase.from("opname_sessions").select("*", { count: "exact", head: true }).eq("status", "PENDING_APPROVAL"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("payment_status", "PENDING_CONFIRMATION"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("rx_status", "PENDING"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "AWAITING_REVIEW"),
    supabase.rpc("report_sales", { p_from: from30, p_to: today }),
    supabase.rpc("report_stock"),
    supabase.from("orders").select("status").gte("created_at", since30Iso),
    supabase.rpc("report_courier", { p_from: from30, p_to: today }),
    supabase.rpc("popular_products", { p_days: 7, p_lim: 25 }),
    supabase.rpc("popular_products", { p_days: 30, p_lim: 25 }),
    supabase.rpc("popular_products", { p_days: 90, p_lim: 25 }),
    supabase
      .from("orders")
      .select("id,code,status,total,created_at,customer:profiles!orders_customer_id_fkey(full_name)")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("audit_logs")
      .select("id,action,entity,created_at,actor:profiles!audit_logs_actor_id_fkey(full_name)")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const salesRows = (sales ?? []) as {
    period: string;
    order_count: number;
    items_sold: number;
    total: number;
  }[];
  const revenue30 = salesRows.reduce((sum, r) => sum + Number(r.total ?? 0), 0);
  const orders30 = salesRows.reduce((sum, r) => sum + Number(r.order_count ?? 0), 0);
  const revenueToday = Number(salesRows.find((r) => String(r.period).slice(0, 10) === today)?.total ?? 0);
  const avgOrder = orders30 > 0 ? Math.round(revenue30 / orders30) : 0;

  const statusCounts: Record<string, number> = {};
  for (const row of statusRows30 ?? []) {
    statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
  }
  const totalOrdersAll30 = (statusRows30 ?? []).length;
  const cancelled30 = statusCounts["CANCELLED"] ?? 0;
  const cancelRate = totalOrdersAll30 > 0 ? ((cancelled30 / totalOrdersAll30) * 100).toFixed(1) : "0.0";

  const stock = (stockRows ?? []) as {
    status: string;
    name: string;
    sku: string;
    total_qty: number;
    stock_value: number | null;
  }[];
  const stockValue = stock.reduce((sum, s) => sum + Number(s.stock_value ?? 0), 0);
  const lowStock = stock.filter((s) => s.status === "LOW" || s.status === "HABIS");
  const nearExpiry = stock.filter((s) => s.status === "NEAR_EXPIRY" || s.status === "KEDALUWARSA");

  const buckets: { day: string; label: string; total: number; count: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = isoDate(d);
    const row = salesRows.find((r) => String(r.period).slice(0, 10) === key);
    buckets.push({
      day: key,
      label: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
      total: Number(row?.total ?? 0),
      count: Number(row?.order_count ?? 0),
    });
  }
  const maxTotal = Math.max(1, ...buckets.map((b) => b.total));
  const maxStatusCount = Math.max(1, ...Object.values(statusCounts));

  const couriersList = (courierPerf ?? []) as {
    courier: string;
    delivered: number;
    failed: number;
    avg_minutes: number | null;
    cod_total: number;
  }[];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Omzet 30 hari" value={formatRupiah(revenue30)} hint={`Hari ini: ${formatRupiah(revenueToday)}`} tone="dark" />
        <StatCard label="Rata-rata / pesanan" value={formatRupiah(avgOrder)} hint={`${orders30} pesanan valid`} tone="yellow" />
        <StatCard label="Pesanan hari ini" value={ordersToday ?? 0} hint={`Batal 30h: ${cancelRate}%`} href="/admin/pesanan" tone="blue" />
        <StatCard label="Nilai persediaan" value={formatRupiah(stockValue)} hint={`${stock.length} SKU aktif`} href="/admin/stok" />
        <StatCard label="Pelanggan baru (30h)" value={newCustomers30 ?? 0} hint={`Total: ${customers ?? 0} customer`} href="/admin/pengguna" />
        <StatCard label="Opname approval" value={pendingOpname ?? 0} href="/admin/opname?status=PENDING_APPROVAL" tone={pendingOpname ? "red" : "plain"} />
        <StatCard label="Transfer menunggu" value={transferPending ?? 0} href="/admin/pesanan?status=PENDING_PAYMENT" tone={transferPending ? "yellow" : "plain"} />
        <StatCard label="Stok kritis" value={lowStock.length + nearExpiry.length} hint={`${lowStock.length} low · ${nearExpiry.length} exp`} href="/admin/stok?status=LOW" tone={lowStock.length ? "red" : "plain"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="30 hari terakhir" title="Omzet harian" action={<Link href="/admin/laporan?type=sales" className="pill-ghost">Laporan R1</Link>} />
          <div className="flex h-52 items-end gap-1" role="img" aria-label="Grafik omzet harian 30 hari terakhir">
            {buckets.map((b, idx) => (
              <div key={b.day} className="group relative flex flex-1 flex-col items-center justify-end gap-1">
                <div
                  className="w-full rounded-t bg-ink transition-all hover:bg-brand-red"
                  style={{ height: `${Math.max(4, (b.total / maxTotal) * 155)}px` }}
                  title={`${b.label}: ${b.count} pesanan · ${formatRupiah(b.total)}`}
                />
                {idx % 5 === 0 || idx === buckets.length - 1 ? (
                  <div className="text-[9px] text-nav-muted">{b.label}</div>
                ) : (
                  <div className="text-[9px] text-transparent" aria-hidden>·</div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="30 hari terakhir" title="Distribusi status pesanan" />
          <div className="space-y-2.5">
            {STATUS_BAR_ORDER.filter((s) => (statusCounts[s] ?? 0) > 0).map((s) => {
              const cnt = statusCounts[s] ?? 0;
              return (
                <div key={s}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span>{ORDER_STATUS_LABEL[s] ?? s}</span>
                    <span className="font-semibold tabular-nums">{cnt}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-black/10">
                    <div
                      className={`h-full rounded-full ${s === "CANCELLED" || s === "DELIVERY_FAILED" ? "bg-brand-red" : s === "DELIVERED" ? "bg-[#2f9e6b]" : "bg-ink"}`}
                      style={{ width: `${Math.max(4, (cnt / maxStatusCount) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {totalOrdersAll30 === 0 && <p className="text-sm text-nav-muted">Belum ada pesanan 30 hari terakhir.</p>}
          </div>
        </section>
      </div>

      <section>
        <SectionTitle eyebrow="Penjualan" title="Top 10 produk terpopuler" action={<Link href="/admin/laporan?type=top_products" className="pill-ghost">Laporan R3</Link>} />
        <PopularTable
          data7={(popular7 ?? []) as PopularRow[]}
          data30={(popular30 ?? []) as PopularRow[]}
          data90={(popular90 ?? []) as PopularRow[]}
          limit={10}
          allowSortToggle
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="30 hari" title="Performa kurir" action={<Link href="/admin/laporan?type=courier" className="pill-ghost">Laporan R7</Link>} />
          <div className="scroll-x">
            <table className="data-table">
              <thead>
                <tr><th>Kurir</th><th className="text-right">Terkirim</th><th className="text-right">Gagal</th><th className="text-right">Rata-rata</th><th className="text-right">COD</th></tr>
              </thead>
              <tbody>
                {couriersList.map((c) => (
                  <tr key={c.courier}>
                    <td className="font-medium">{c.courier}</td>
                    <td className="text-right tabular-nums">{c.delivered}</td>
                    <td className="text-right tabular-nums">{c.failed}</td>
                    <td className="text-right tabular-nums">{c.avg_minutes !== null ? `${c.avg_minutes} mnt` : "—"}</td>
                    <td className="text-right tabular-nums">{formatRupiah(Number(c.cod_total ?? 0))}</td>
                  </tr>
                ))}
                {!couriersList.length && <tr><td colSpan={5} className="py-4 text-center text-nav-muted">Belum ada data kurir.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="Tindak lanjut" title="Perlu tindakan" />
          <ul className="divide-y divide-nav-line text-sm">
            <li className="flex items-center justify-between py-2.5">
              <span>Opname menunggu approval</span>
              <Link href="/admin/opname?status=PENDING_APPROVAL" className="font-semibold underline underline-offset-2">{pendingOpname ?? 0}</Link>
            </li>
            <li className="flex items-center justify-between py-2.5">
              <span>Transfer menunggu konfirmasi</span>
              <Link href="/admin/pesanan?status=PENDING_PAYMENT" className="font-semibold underline underline-offset-2">{transferPending ?? 0}</Link>
            </li>
            <li className="flex items-center justify-between py-2.5">
              <span>Pesanan menunggu review</span>
              <Link href="/admin/pesanan?status=AWAITING_REVIEW" className="font-semibold underline underline-offset-2">{awaitingReview ?? 0}</Link>
            </li>
            <li className="flex items-center justify-between py-2.5">
              <span>Resep pending verifikasi</span>
              <Link href="/admin/resep" className="font-semibold underline underline-offset-2">{rxPending ?? 0}</Link>
            </li>
            <li className="flex items-center justify-between py-2.5">
              <span>Stok rendah / habis</span>
              <Link href="/admin/stok?status=LOW" className="font-semibold underline underline-offset-2">{lowStock.length}</Link>
            </li>
            <li className="flex items-center justify-between py-2.5">
              <span>Near expiry / kedaluwarsa</span>
              <Link href="/admin/stok?status=NEAR_EXPIRY" className="font-semibold underline underline-offset-2">{nearExpiry.length}</Link>
            </li>
          </ul>
          <div className="mt-4 border-t border-nav-line pt-3 text-xs text-nav-muted">
            Akun aktif: {customers ?? 0} customer · {staff ?? 0} pegawai · {couriers ?? 0} kurir · {admins ?? 0} admin
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="Antrean" title="Pesanan terbaru" action={<Link href="/admin/pesanan" className="pill-ghost">Semua</Link>} />
          <div className="scroll-x">
            <table className="data-table">
              <thead><tr><th>Kode</th><th>Customer</th><th>Status</th><th>Total</th><th>Waktu</th></tr></thead>
              <tbody>
                {(recentOrders ?? []).map((o) => (
                  <tr key={o.id}>
                    <td className="font-mono text-xs">
                      <Link href={`/admin/pesanan/${o.id}`} className="underline underline-offset-2">{o.code}</Link>
                    </td>
                    <td>{(o.customer as { full_name?: string } | null)?.full_name ?? "—"}</td>
                    <td><OrderStatusBadge status={o.status} /></td>
                    <td className="tabular-nums">{formatRupiah(o.total)}</td>
                    <td className="text-xs text-nav-muted">{formatDateTime(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="Jejak" title="Audit terbaru" action={<Link href="/admin/audit" className="pill-ghost">Semua</Link>} />
          <ul className="divide-y divide-nav-line text-sm">
            {(auditRows ?? []).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="truncate font-medium">{a.action}</div>
                  <div className="text-[11px] text-nav-muted">
                    {(a.actor as { full_name?: string } | null)?.full_name ?? "Sistem"} · {a.entity} · {timeAgo(a.created_at)}
                  </div>
                </div>
                <Badge tone="neutral">{formatDateTime(a.created_at)}</Badge>
              </li>
            ))}
            {!auditRows?.length && <li className="py-3 text-nav-muted">Belum ada aktivitas.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
