import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, isoDate, timeAgo } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { StatCard, SectionTitle, Badge } from "@/components/ui/primitives";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { PopularTable } from "@/components/staff/PopularTable";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard Pegawai" };

export default async function PegawaiDashboard() {
  const supabase = await createClient();

  const [
    { count: awaitingReview },
    { count: rxPending },
    { count: transferPending },
    { count: packed },
    { count: processing },
    { count: onDelivery },
    { count: opnameDraft },
    { count: opnamePending },
    { data: stockRows },
    { data: movements },
    { data: recentOrders },
    { data: popular7 },
    { data: popular30 },
    { data: popular90 },
  ] = await Promise.all([
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "AWAITING_REVIEW"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("rx_status", "PENDING"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("payment_status", "PENDING_CONFIRMATION"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "PACKED"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "PROCESSING"),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "ON_DELIVERY"),
    supabase.from("opname_sessions").select("*", { count: "exact", head: true }).eq("status", "DRAFT"),
    supabase.from("opname_sessions").select("*", { count: "exact", head: true }).eq("status", "PENDING_APPROVAL"),
    supabase.rpc("report_stock"),
    supabase
      .from("stock_movements")
      .select("id,type,qty_change,note,created_at,products(name)")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("orders")
      .select("id,code,status,total,created_at,customer:profiles!orders_customer_id_fkey(full_name)")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.rpc("popular_products", { p_days: 7, p_lim: 5 }),
    supabase.rpc("popular_products", { p_days: 30, p_lim: 5 }),
    supabase.rpc("popular_products", { p_days: 90, p_lim: 5 }),
  ]);

  const stock = (stockRows ?? []) as {
    sku: string; name: string; total_qty: number; sellable_qty: number; status: string; reorder_level: number;
  }[];
  const lowStock = stock.filter((s) => s.status === "LOW" || s.status === "HABIS").slice(0, 6);
  const nearExpiry = stock.filter((s) => s.status === "NEAR_EXPIRY" || s.status === "KEDALUWARSA").slice(0, 6);

  const sevenDaysAgo = new Date(Date.now() - 6 * 86400000);
  const { data: weekOrders } = await supabase
    .from("orders")
    .select("created_at,status")
    .gte("created_at", sevenDaysAgo.toISOString());
  const dayBuckets: { day: string; label: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = isoDate(d);
    dayBuckets.push({
      day: key,
      label: d.toLocaleDateString("id-ID", { weekday: "short" }),
      count: (weekOrders ?? []).filter((o) => isoDate(new Date(o.created_at)) === key).length,
    });
  }
  const maxDay = Math.max(1, ...dayBuckets.map((d) => d.count));

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Menunggu verifikasi" value={awaitingReview ?? 0} href="/pegawai/pesanan?status=AWAITING_REVIEW" tone="yellow" />
        <StatCard label="Resep pending" value={rxPending ?? 0} href="/pegawai/resep" tone="blue" />
        <StatCard label="Transfer menunggu" value={transferPending ?? 0} href="/pegawai/pesanan?status=PENDING_PAYMENT" tone="red" />
        <StatCard label="Siap packing" value={processing ?? 0} href="/pegawai/pesanan?status=PROCESSING" />
        <StatCard label="Siap assign kurir" value={packed ?? 0} href="/pegawai/pesanan?status=PACKED" />
        <StatCard label="Sedang dikirim" value={onDelivery ?? 0} href="/pegawai/pesanan?status=ON_DELIVERY" tone="dark" />
        <StatCard label="Low stock" value={lowStock.length} href="/pegawai/stok?status=LOW" tone="red" />
        <StatCard label="Near expiry" value={nearExpiry.length} href="/pegawai/stok?status=NEAR_EXPIRY" tone="yellow" />
        <StatCard label="Opname draft" value={opnameDraft ?? 0} href="/pegawai/opname" />
        <StatCard label="Opname approval" value={opnamePending ?? 0} href="/pegawai/opname?status=PENDING_APPROVAL" />
        <StatCard label="Total produk aktif" value={stock.length} href="/pegawai/produk" />
        <StatCard label="Ledger hari ini" value={(movements ?? []).length} href="/pegawai/stok" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="7 hari terakhir" title="Pesanan masuk" />
          <div className="flex h-48 items-end gap-3" role="img" aria-label="Grafik pesanan masuk 7 hari terakhir">
            {dayBuckets.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                <div className="text-[11px] font-semibold tabular-nums">{d.count}</div>
                <div
                  className="w-full rounded-t-lg bg-ink transition-all"
                  style={{ height: `${Math.max(6, (d.count / maxDay) * 130)}px` }}
                />
                <div className="text-[10px] uppercase text-nav-muted">{d.label}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="Aktivitas" title="Mutasi stok terakhir" action={<Link href="/pegawai/stok" className="pill-ghost">Stok</Link>} />
          <ul className="divide-y divide-nav-line text-sm">
            {(movements ?? []).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate font-medium">{(m.products as { name?: string } | null)?.name ?? "Produk"}</div>
                  <div className="text-[11px] text-nav-muted">{m.type} · {timeAgo(m.created_at)}</div>
                </div>
                <span className={`shrink-0 font-semibold tabular-nums ${m.qty_change < 0 ? "text-danger" : "text-ok"}`}>
                  {m.qty_change > 0 ? "+" : ""}{m.qty_change}
                </span>
              </li>
            ))}
            {!movements?.length && <li className="py-3 text-nav-muted">Belum ada mutasi.</li>}
          </ul>
        </section>
      </div>

      <section>
        <SectionTitle
          eyebrow="Paling banyak terjual"
          title="Top 5 produk terpopuler"
          action={<Link href="/pegawai/laporan?type=top_products" className="pill-ghost">Laporan →</Link>}
        />
        <PopularTable data7={(popular7 ?? []) as never} data30={(popular30 ?? []) as never} data90={(popular90 ?? []) as never} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="Perlu tindakan" title="Low stock" action={<Link href="/pegawai/stok" className="pill-ghost">Kelola</Link>} />
          <div className="divide-y divide-nav-line text-sm">
            {lowStock.map((s) => (
              <div key={s.sku} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-[11px] text-nav-muted">{s.sku} · reorder {s.reorder_level}</div>
                </div>
                <Badge tone={s.status === "HABIS" ? "danger" : "warn"}>{s.total_qty} tersisa</Badge>
              </div>
            ))}
            {!lowStock.length && <p className="py-3 text-nav-muted">Tidak ada produk low stock.</p>}
          </div>
        </section>

        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <SectionTitle eyebrow="Perlu tindakan" title="Near expiry" action={<Link href="/pegawai/stok" className="pill-ghost">Kelola</Link>} />
          <div className="divide-y divide-nav-line text-sm">
            {nearExpiry.map((s) => (
              <div key={s.sku} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-[11px] text-nav-muted">{s.sku}</div>
                </div>
                <Badge tone={s.status === "KEDALUWARSA" ? "danger" : "warn"}>{s.status === "KEDALUWARSA" ? "Kedaluwarsa" : "≤60 hari"}</Badge>
              </div>
            ))}
            {!nearExpiry.length && <p className="py-3 text-nav-muted">Tidak ada batch mendekati kedaluwarsa.</p>}
          </div>
        </section>
      </div>

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <SectionTitle eyebrow="Antrean" title="Pesanan terbaru" action={<Link href="/pegawai/pesanan" className="pill-ghost">Semua pesanan</Link>} />
        <div className="scroll-x">
          <table className="data-table">
            <thead><tr><th>Kode</th><th>Customer</th><th>Status</th><th>Total</th><th>Waktu</th><th /></tr></thead>
            <tbody>
              {(recentOrders ?? []).map((o) => (
                <tr key={o.id}>
                  <td className="font-mono text-xs">{o.code}</td>
                  <td>{(o.customer as { full_name?: string } | null)?.full_name ?? "—"}</td>
                  <td><OrderStatusBadge status={o.status} /></td>
                  <td className="tabular-nums">{formatRupiah(o.total)}</td>
                  <td className="text-xs text-nav-muted">{formatDateTime(o.created_at)}</td>
                  <td><Link href={`/pegawai/pesanan?focus=${o.id}`} className="pill-ghost">Detail</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
