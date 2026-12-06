import Link from "next/link";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, todayIso } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { REPORTS, REPORT_LIST, isReportKey, type ReportColumn } from "@/lib/reports";
import { PrintButton } from "@/components/staff/PrintButton";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Laporan" };

const PER_PAGE = 25;

function defaultFrom() {
  return new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
}

function renderCell(value: unknown, col: ReportColumn) {
  if (value === null || value === undefined || value === "") return "—";
  if (col.kind === "money") return formatRupiah(Number(value));
  if (col.kind === "number") return Number(value).toLocaleString("id-ID");
  if (col.kind === "date") return formatDate(String(value));
  if (col.kind === "datetime") return formatDateTime(String(value));
  return String(value);
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; from?: string; to?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const type = isReportKey(sp.type) ? sp.type : "orders";
  const def = REPORTS[type];
  const from = sp.from || defaultFrom();
  const to = sp.to || todayIso();
  const page = Math.max(1, Number(sp.page ?? "1") || 1);

  const { profile } = await getSession();
  const role = profile?.role ?? "CUSTOMER";
  const allowed = ["PEGAWAI", "ADMIN"].includes(role) && (!def.adminOnly || role === "ADMIN");

  let rows: Record<string, unknown>[] = [];
  let error: string | null = null;
  if (allowed) {
    const supabase = await createClient();
    const args = def.range ? { p_from: from, p_to: to } : undefined;
    const res = await supabase.rpc(def.rpc, args as never);
    if (res.error) error = res.error.message;
    else rows = (res.data ?? []) as Record<string, unknown>[];
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const current = Math.min(page, totalPages);
  const slice = rows.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const exportBase = `/api/reports/${type}/export`;

  const visibleReports = REPORT_LIST.filter((r) => !r.adminOnly || role === "ADMIN");

  return (
    <div className="space-y-5">
      <div className="no-print rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <form id="report-filter" method="get" className="grid gap-3 md:grid-cols-[1.3fr_1fr_1fr_auto]">
          <div>
            <label htmlFor="type" className="field-label">Jenis laporan</label>
            <select id="type" className="field" defaultValue={type} name="type">
              {visibleReports.map((r) => (
                <option key={r.key} value={r.key}>{r.code} · {r.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="from" className="field-label">Dari tanggal</label>
            <input id="from" type="date" name="from" defaultValue={from} className="field" disabled={!def.range} />
          </div>
          <div>
            <label htmlFor="to" className="field-label">Sampai tanggal</label>
            <input id="to" type="date" name="to" defaultValue={to} className="field" disabled={!def.range} />
          </div>
          <div className="flex items-end gap-2">
            <button className="pill-btn h-[46px]" type="submit">Tampilkan</button>
          </div>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-nav-muted">Preset:</span>
          {[
            { d: 6, label: "7 hari" },
            { d: 29, label: "30 hari" },
            { d: 89, label: "90 hari" },
          ].map((p) => {
            const f = new Date(Date.now() - p.d * 86400000).toISOString().slice(0, 10);
            return (
              <Link
                key={p.d}
                href={`/pegawai/laporan?type=${type}&from=${f}&to=${todayIso()}`}
                className="rounded-full border border-nav-rule px-3 py-1 hover:bg-black/5"
              >
                {p.label}
              </Link>
            );
          })}
          <span className="mx-2 h-3 w-px bg-nav-rule" aria-hidden />
          <a href={`${exportBase}?format=csv&from=${from}&to=${to}`} className="rounded-full border border-nav-rule px-3 py-1 font-semibold hover:bg-black/5">CSV</a>
          <a href={`${exportBase}?format=xlsx&from=${from}&to=${to}`} className="rounded-full border border-nav-rule px-3 py-1 font-semibold hover:bg-black/5">XLSX</a>
          <PrintButton label="Cetak / Simpan PDF" />
        </div>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="label-xs mb-1">{def.code} · {def.range ? `${from} s/d ${to}` : "snapshot"}</div>
            <h2 className="display-sm text-2xl">{def.label}</h2>
            <p className="text-sm text-nav-muted">{def.description}</p>
          </div>
          <span className="text-xs text-nav-muted">{rows.length.toLocaleString("id-ID")} baris</span>
        </div>

        {!allowed ? (
          <div className="rounded-tile bg-[#fbe0da] p-6 text-sm text-[#8c2b1a]">
            Laporan ini hanya dapat diakses oleh admin.
          </div>
        ) : error ? (
          <div className="rounded-tile bg-[#fbe0da] p-6 text-sm text-[#8c2b1a]">{error}</div>
        ) : rows.length === 0 ? (
          <div className="rounded-tile border border-dashed border-nav-rule p-10 text-center text-sm text-nav-muted">
            Tidak ada data pada periode ini.
          </div>
        ) : (
          <>
            <div className="scroll-x rounded-tile bg-white shadow-[inset_0_0_0_1px_var(--nav-line)] print-page">
              <table className="data-table min-w-[820px]">
                <thead>
                  <tr>
                    {def.columns.map((c) => (
                      <th key={c.key} className={c.kind === "money" || c.kind === "number" ? "text-right" : undefined}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slice.map((row, i) => (
                    <tr key={i}>
                      {def.columns.map((c) => (
                        <td
                          key={c.key}
                          className={cn(
                            c.kind === "money" || c.kind === "number" ? "text-right tabular-nums" : "",
                            c.kind === "money" ? "whitespace-nowrap" : ""
                          )}
                        >
                          {renderCell(row[c.key], c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <nav className="no-print mt-3 flex flex-wrap items-center justify-center gap-2 text-sm" aria-label="Paginasi laporan">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((n) => n === 1 || n === totalPages || Math.abs(n - current) <= 2)
                  .map((n, idx, arr) => (
                    <span key={n} className="flex items-center gap-2">
                      {idx > 0 && arr[idx - 1] !== n - 1 && <span className="text-nav-muted">…</span>}
                      <Link
                        href={`/pegawai/laporan?type=${type}&from=${from}&to=${to}&page=${n}`}
                        className={cn(
                          "rounded-full border border-nav-rule px-3 py-1",
                          n === current ? "bg-ink text-white" : "bg-white hover:bg-black/5"
                        )}
                      >
                        {n}
                      </Link>
                    </span>
                  ))}
              </nav>
            )}
            <p className="no-print mt-2 text-center text-[11px] text-nav-muted">
              Menampilkan {slice.length} dari {rows.length} baris. Ekspor CSV/XLSX memuat seluruh baris.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
