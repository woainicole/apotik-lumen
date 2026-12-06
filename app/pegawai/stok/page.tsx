import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { InboundForm, AdjustForm } from "@/components/staff/StockForms";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Stok & Batch" };

type StockRow = {
  sku: string;
  name: string;
  category: string;
  total_qty: number;
  sellable_qty: number;
  reorder_level: number;
  status: string;
  stock_value: number | null;
};

const STATUSES = ["", "AMAN", "LOW", "NEAR_EXPIRY", "KEDALUWARSA", "HABIS"];
const statusTone: Record<string, "ok" | "warn" | "danger" | "neutral"> = {
  AMAN: "ok",
  LOW: "warn",
  NEAR_EXPIRY: "warn",
  KEDALUWARSA: "danger",
  HABIS: "danger",
};
const statusLabel: Record<string, string> = {
  AMAN: "Aman",
  LOW: "Low stock",
  NEAR_EXPIRY: "Near expiry",
  KEDALUWARSA: "Kedaluwarsa",
  HABIS: "Habis",
};

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();

  const [{ data: stockData }, { data: batchRows }, { data: productRows }, { data: movements }] = await Promise.all([
    supabase.rpc("report_stock"),
    supabase
      .from("stock_batches")
      .select("id,quantity,batch_no,expiry_date,products(name,sku,unit)")
      .order("expiry_date", { ascending: true })
      .limit(300),
    supabase.from("products").select("id,name,sku,unit").eq("is_active", true).order("name"),
    supabase
      .from("stock_movements")
      .select("id,type,qty_change,note,created_at,products(name)")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  let rows = (stockData ?? []) as StockRow[];
  if (sp.status) rows = rows.filter((r) => r.status === sp.status);
  if (sp.q) {
    const q = sp.q.toLowerCase();
    rows = rows.filter((r) => r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q));
  }

  const batches = ((batchRows ?? []) as unknown as {
    id: string;
    quantity: number;
    batch_no: string;
    expiry_date: string;
    products: { name: string; sku: string; unit: string } | null;
  }[]).map((b) => ({
    id: b.id,
    label: `${b.products?.name ?? "Produk"} · ${b.batch_no} · exp ${b.expiry_date}`,
    quantity: b.quantity,
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-1 text-lg">Barang masuk</h2>
          <p className="mb-3 text-xs text-nav-muted">Setiap penerimaan batch tercatat sebagai movement INBOUND.</p>
          <InboundForm products={(productRows ?? []) as never} />
        </section>
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-1 text-lg">Koreksi stok</h2>
          <p className="mb-3 text-xs text-nav-muted">Hanya untuk kasus mendesak; alasan wajib diisi.</p>
          <AdjustForm batches={batches} />
        </section>
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="label-xs mb-1">Persediaan</div>
            <h2 className="display-sm text-2xl">Status stok</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/pegawai/laporan?type=stock" className="pill-ghost">Laporan stok</Link>
            <Link href="/pegawai/laporan?type=expiry" className="pill-ghost">Batch & expiry</Link>
            <Link href="/pegawai/opname" className="pill-btn">Mulai Opname</Link>
          </div>
        </div>

        <form method="get" className="mb-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[200px] flex-1">
            <label htmlFor="q" className="field-label">Cari produk</label>
            <input id="q" name="q" defaultValue={sp.q ?? ""} className="field" placeholder="Nama atau SKU" />
          </div>
          <div>
            <label htmlFor="status" className="field-label">Status</label>
            <select id="status" name="status" defaultValue={sp.status ?? ""} className="field min-w-[160px]">
              {STATUSES.map((s) => (
                <option key={s || "all"} value={s}>{s ? statusLabel[s] : "Semua status"}</option>
              ))}
            </select>
          </div>
          <button className="pill-btn h-[46px]">Terapkan</button>
          <Link href="/pegawai/stok" className="pill-ghost h-[46px]">Reset</Link>
        </form>

        {rows.length === 0 ? (
          <EmptyState title="Tidak ada data stok" description="Tambahkan batch lewat form barang masuk." />
        ) : (
          <div className="scroll-x rounded-tile bg-white shadow-[inset_0_0_0_1px_var(--nav-line)]">
            <table className="data-table min-w-[820px]">
              <thead>
                <tr><th>SKU</th><th>Produk</th><th>Kategori</th><th>Total</th><th>Layak jual</th><th>Reorder</th><th>Status</th><th>Nilai stok</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.sku}>
                    <td className="font-mono text-xs">{r.sku}</td>
                    <td className="font-medium">{r.name}</td>
                    <td className="text-xs text-nav-muted">{r.category}</td>
                    <td className="tabular-nums">{r.total_qty}</td>
                    <td className="tabular-nums">{r.sellable_qty}</td>
                    <td className="tabular-nums">{r.reorder_level}</td>
                    <td><Badge tone={statusTone[r.status] ?? "neutral"}>{statusLabel[r.status] ?? r.status}</Badge></td>
                    <td className="tabular-nums">{r.stock_value !== null ? formatRupiah(r.stock_value) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-3 text-lg">Batch aktif</h2>
          <div className="scroll-x max-h-[420px] overflow-y-auto">
            <table className="data-table">
              <thead><tr><th>Produk</th><th>Batch</th><th>Qty</th><th>Exp</th></tr></thead>
              <tbody>
                {((batchRows ?? []) as unknown as {
                  id: string;
                  quantity: number;
                  batch_no: string;
                  expiry_date: string;
                  products: { name: string; sku: string } | null;
                }[]).map((b) => (
                  <tr key={b.id}>
                    <td className="text-sm">{b.products?.name ?? "—"}</td>
                    <td className="font-mono text-xs">{b.batch_no}</td>
                    <td className="tabular-nums">{b.quantity}</td>
                    <td className="text-xs">{b.expiry_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-3 text-lg">Ledger terbaru</h2>
          <ul className="divide-y divide-nav-line text-sm">
            {(movements ?? []).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="truncate font-medium">{(m.products as { name?: string } | null)?.name ?? "Produk"}</div>
                  <div className="text-[11px] text-nav-muted">{m.type} · {formatDateTime(m.created_at)}</div>
                  {m.note && <div className="truncate text-[11px] text-nav-muted">{m.note}</div>}
                </div>
                <span className={cn("shrink-0 font-semibold tabular-nums", m.qty_change < 0 ? "text-danger" : "text-ok")}>
                  {m.qty_change > 0 ? "+" : ""}{m.qty_change}
                </span>
              </li>
            ))}
            {!movements?.length && <li className="py-3 text-nav-muted">Belum ada mutasi.</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
