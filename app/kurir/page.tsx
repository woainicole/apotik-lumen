import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatTime, timeAgo } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { RealtimeRefresh } from "@/components/staff/RealtimeRefresh";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tugas Kurir" };

const TABS = [
  { key: "baru", label: "Baru", statuses: ["ASSIGNED"] },
  { key: "diantar", label: "Diantar", statuses: ["PICKED_UP", "ON_DELIVERY"] },
  { key: "riwayat", label: "Riwayat", statuses: ["DELIVERED", "DELIVERY_FAILED", "CANCELLED"] },
];

export default async function CourierHome({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/kurir");
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === (sp.tab ?? "baru")) ?? TABS[0];

  const supabase = await createClient();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [{ data: orders }, { data: todayEvents }] = await Promise.all([
    supabase
      .from("orders")
      .select("id,code,status,total,payment_method,payment_status,address_snapshot,created_at,customer:profiles!orders_customer_id_fkey(full_name,phone)")
      .eq("courier_id", user.id)
      .in("status", tab.statuses)
      .order("created_at", { ascending: true }),
    supabase
      .from("order_events")
      .select("status,order_id,created_at")
      .eq("actor_id", user.id)
      .gte("created_at", startOfDay.toISOString()),
  ]);

  const deliveredToday = (todayEvents ?? []).filter((e) => e.status === "DELIVERED").length;
  const failedToday = (todayEvents ?? []).filter((e) => e.status === "DELIVERY_FAILED").length;
  const activeCount = tab.key === "riwayat" ? 0 : (orders ?? []).length;

  return (
    <div className="space-y-4">
      <RealtimeRefresh tables={["orders", "order_events"]} />

      <div className="rounded-tile bg-card-dark p-5 text-white">
        <div className="label-xs text-white/50">Hari ini</div>
        <div className="mt-1 display-sm text-2xl">Halo, {profile?.full_name ?? "Kurir"}</div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-2xl font-black tabular-nums">{activeCount}</div>
            <div className="text-[10px] uppercase tracking-widest text-white/50">Tugas aktif</div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-2xl font-black tabular-nums text-[#8fe0b5]">{deliveredToday}</div>
            <div className="text-[10px] uppercase tracking-widest text-white/50">Terkirim</div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-2xl font-black tabular-nums text-[#ffb3a6]">{failedToday}</div>
            <div className="text-[10px] uppercase tracking-widest text-white/50">Gagal</div>
          </div>
        </div>
      </div>

      <nav className="scroll-x flex gap-2" aria-label="Filter tugas">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/kurir?tab=${t.key}`}
            className={cn(
              "shrink-0 rounded-full border border-nav-rule px-4 py-2 text-sm font-medium",
              tab.key === t.key ? "bg-ink text-white" : "bg-white"
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {(orders ?? []).length === 0 ? (
        <EmptyState
          title={tab.key === "riwayat" ? "Belum ada riwayat" : "Tidak ada tugas"}
          description={tab.key === "riwayat" ? "Tugas yang selesai akan tampil di sini." : "Tugas baru dari pegawai akan muncul otomatis."}
          icon="🛵"
        />
      ) : (
        <div className="space-y-3">
          {(orders ?? []).map((o) => {
            const addr = (o.address_snapshot ?? {}) as Record<string, string>;
            const customer = o.customer as { full_name?: string; phone?: string } | null;
            // Nomor penerima: utamakan nomor di alamat pengiriman, lalu nomor profil customer.
            const phone = (addr.phone || customer?.phone || "").trim();
            return (
              <Link
                key={o.id}
                href={`/kurir/tugas/${o.id}`}
                className="block rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)] transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{o.code}</span>
                      <OrderStatusBadge status={o.status} />
                      {o.payment_method === "COD" && <Badge tone="warn">COD</Badge>}
                    </div>
                    <p className="mt-1 text-sm font-medium">{customer?.full_name ?? addr.recipient}</p>
                    <p className="text-sm tabular-nums text-nav-muted">📞 {phone || "Nomor belum tersedia"}</p>
                    <p className="text-sm text-nav-muted">{addr.street}, {addr.district}</p>
                    <p className="text-[11px] text-nav-muted">Dibuat {formatDateTime(o.created_at)} · {timeAgo(o.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold tabular-nums">{formatRupiah(o.total)}</div>
                    <div className="text-[11px] text-nav-muted">{o.payment_method === "COD" ? "Tagih tunai" : o.payment_status}</div>
                    <div className="mt-1 text-xs font-semibold underline underline-offset-2">Buka tugas →</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <p className="text-center text-[11px] text-nav-muted">
        Target sentuh tombol aksi ≥ 44px. Data diperbarui otomatis.
      </p>
    </div>
  );
}
