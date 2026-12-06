import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { OrderStatusBadge } from "@/components/domain/OrderStatusBadge";
import { EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pesanan Saya" };

const TABS = [
  { key: "", label: "Semua", statuses: [] as string[] },
  { key: "bayar", label: "Perlu Bayar", statuses: ["PENDING_PAYMENT"] },
  { key: "proses", label: "Diproses", statuses: ["AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED", "PICKED_UP", "ON_DELIVERY"] },
  { key: "selesai", label: "Selesai", statuses: ["DELIVERED"] },
  { key: "batal", label: "Batal / Gagal", statuses: ["CANCELLED", "DELIVERY_FAILED"] },
];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/pesanan");
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === (sp.tab ?? "")) ?? TABS[0];

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id,code,status,total,payment_method,payment_status,rx_status,created_at")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });
  if (tab.statuses.length) query = query.in("status", tab.statuses);

  const { data: orders } = await query;
  const ids = (orders ?? []).map((o) => o.id);
  const { data: items } = ids.length
    ? await supabase.from("order_items").select("order_id,name_snapshot,qty").in("order_id", ids)
    : { data: [] as { order_id: string; name_snapshot: string; qty: number }[] };

  const itemMap: Record<string, { name_snapshot: string; qty: number }[]> = {};
  for (const it of items ?? []) {
    itemMap[it.order_id] = [...(itemMap[it.order_id] ?? []), { name_snapshot: it.name_snapshot, qty: it.qty }];
  }

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 md:px-6 md:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-xs mb-1">Akun</div>
          <h1 className="display-xl text-[clamp(38px,7vw,56px)]">Pesanan Saya</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/profil" className="pill-ghost">Profil</Link>
          <Link href="/produk" className="pill-btn">Belanja lagi</Link>
        </div>
      </div>

      <nav className="scroll-x mb-6 flex gap-2" aria-label="Filter status pesanan">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key ? `/pesanan?tab=${t.key}` : "/pesanan"}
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
          title="Belum ada pesanan"
          description="Pesanan yang Anda buat akan muncul di sini beserta status pengirimannya."
          action={<Link href="/produk" className="pill-btn">Mulai belanja</Link>}
        />
      ) : (
        <div className="space-y-3">
          {(orders ?? []).map((o) => (
            <Link
              key={o.id}
              href={`/pesanan/${o.id}`}
              className="block rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)] transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-black uppercase">{o.code}</span>
                    <OrderStatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 text-xs text-nav-muted">{formatDateTime(o.created_at)}</p>
                  <p className="mt-1 text-sm text-ink/75">
                    {(itemMap[o.id] ?? []).slice(0, 3).map((i) => `${i.name_snapshot} ×${i.qty}`).join(", ")}
                    {(itemMap[o.id]?.length ?? 0) > 3 ? ` +${(itemMap[o.id]?.length ?? 0) - 3} lainnya` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{formatRupiah(o.total)}</div>
                  <div className="text-[11px] text-nav-muted">{o.payment_method} · {o.payment_status}</div>
                  <div className="mt-1 text-xs font-semibold underline underline-offset-2">Lihat detail →</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
