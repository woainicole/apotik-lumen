import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, timeAgo } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { EmptyState } from "@/components/ui/primitives";
import { PrescriptionActions } from "@/components/staff/PrescriptionActions";
import { RealtimeRefresh } from "@/components/staff/RealtimeRefresh";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verifikasi Resep" };

type Row = {
  id: string;
  code: string;
  rx_file_path: string | null;
  rx_status: string;
  created_at: string;
  total: number;
  customer: { full_name: string; phone: string | null } | null;
};

export default async function PrescriptionQueuePage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("id,code,rx_file_path,rx_status,created_at,total,customer:profiles!orders_customer_id_fkey(full_name,phone)")
    .eq("rx_status", "PENDING")
    .order("created_at", { ascending: true });

  const rows = (data ?? []) as unknown as Row[];
  const signed = new Map<string, string>();
  for (const row of rows) {
    if (!row.rx_file_path) continue;
    const { data: s } = await supabase.storage.from("prescriptions").createSignedUrl(row.rx_file_path, 60);
    if (s?.signedUrl) signed.set(row.id, s.signedUrl);
  }

  return (
    <div>
      <RealtimeRefresh tables={["orders"]} />
      <div className="mb-4 rounded-tile bg-brand-yellow p-4 text-sm">
        <strong>{rows.length} resep</strong> menunggu verifikasi. Tautan file berlaku 60 detik dan
        dibuat ulang setiap halaman dimuat.
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Tidak ada resep pending" description="Resep baru akan muncul otomatis di sini." icon="✓" />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const url = signed.get(row.id);
            return (
              <article key={row.id} className="rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/pegawai/pesanan/${row.id}`} className="font-mono text-sm font-semibold underline underline-offset-2">
                        {row.code}
                      </Link>
                      <span className="badge bg-brand-yellow">PENDING</span>
                    </div>
                    <p className="mt-1 text-sm font-medium">{row.customer?.full_name ?? "Customer"}</p>
                    <p className="text-xs text-nav-muted">
                      {row.customer?.phone ?? "—"} · dibuat {formatDateTime(row.created_at)} ({timeAgo(row.created_at)})
                    </p>
                    <p className="mt-1 text-sm">Total pesanan: <strong>{formatRupiah(row.total)}</strong></p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {url ? (
                      <a href={url} target="_blank" rel="noreferrer" className="pill-ghost">
                        Lihat Resep ↗
                      </a>
                    ) : (
                      <span className="text-xs text-danger">File resep tidak ditemukan</span>
                    )}
                    <Link href={`/pegawai/pesanan/${row.id}`} className="pill-ghost">Detail</Link>
                  </div>
                </div>
                <div className="mt-4 border-t border-nav-line pt-3">
                  <PrescriptionActions orderId={row.id} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
