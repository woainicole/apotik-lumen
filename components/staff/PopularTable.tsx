"use client";

import { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/money";

export type PopularRow = {
  product_id: string;
  name: string;
  qty_sold: number;
  revenue: number | null;
  order_count: number | null;
};

export function PopularTable({
  data7,
  data30,
  data90,
  limit,
  allowSortToggle = false,
}: {
  data7: PopularRow[];
  data30: PopularRow[];
  data90: PopularRow[];
  limit?: number;
  allowSortToggle?: boolean;
}) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [sortBy, setSortBy] = useState<"qty" | "revenue">("qty");
  const raw = days === 7 ? data7 : days === 30 ? data30 : data90;
  const showRevenue = raw.some((d) => d.revenue !== null);

  const data = useMemo(() => {
    const sorted = [...raw].sort((a, b) => {
      if (sortBy === "revenue" && showRevenue) {
        return Number(b.revenue ?? 0) - Number(a.revenue ?? 0) || Number(b.qty_sold) - Number(a.qty_sold);
      }
      return Number(b.qty_sold) - Number(a.qty_sold) || Number(b.revenue ?? 0) - Number(a.revenue ?? 0);
    });
    return limit ? sorted.slice(0, limit) : sorted;
  }, [raw, sortBy, showRevenue, limit]);

  return (
    <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d as 7 | 30 | 90)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                days === d ? "bg-ink text-white" : "border border-nav-rule"
              }`}
            >
              {d} hari
            </button>
          ))}
        </div>

        {allowSortToggle && showRevenue && (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-nav-muted">Urut:</span>
            <button
              type="button"
              onClick={() => setSortBy("qty")}
              className={`rounded-full px-3 py-1 font-semibold ${
                sortBy === "qty" ? "bg-brand-yellow text-ink" : "border border-nav-rule"
              }`}
            >
              Qty
            </button>
            <button
              type="button"
              onClick={() => setSortBy("revenue")}
              className={`rounded-full px-3 py-1 font-semibold ${
                sortBy === "revenue" ? "bg-brand-yellow text-ink" : "border border-nav-rule"
              }`}
            >
              Omzet
            </button>
          </div>
        )}
      </div>
      <div className="scroll-x">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th><th>Produk</th><th>Qty terjual</th>{showRevenue && <th>Omzet</th>}<th>Pesanan</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={row.product_id}>
                <td className="font-semibold">{i + 1}</td>
                <td className="font-medium">{row.name}</td>
                <td className="tabular-nums">{row.qty_sold}</td>
                {showRevenue && <td className="tabular-nums">{row.revenue !== null ? formatRupiah(row.revenue) : "—"}</td>}
                <td className="tabular-nums">{row.order_count ?? "—"}</td>
              </tr>
            ))}
            {!data.length && (
              <tr><td colSpan={showRevenue ? 5 : 4} className="py-4 text-center text-nav-muted">Belum ada penjualan pada periode ini.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
