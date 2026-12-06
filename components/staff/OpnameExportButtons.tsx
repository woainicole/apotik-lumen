"use client";

import type { OpnameItem } from "./OpnameTable";

function csvEscape(value: string) {
  if (/[",\n\r;]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => r.map(csvEscape).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function OpnameExportButtons({ code, items }: { code: string; items: OpnameItem[] }) {
  function downloadBlindSheet() {
    downloadCsv(
      `${code.toLowerCase()}-lembar-hitung.csv`,
      ["SKU", "Produk", "Batch", "Kedaluwarsa", "Qty Fisik", "Alasan", "Catatan"],
      items.map((it) => [it.sku, it.product_name, it.batch_no, it.expiry_date, "", "", ""])
    );
  }

  function downloadResult() {
    downloadCsv(
      `${code.toLowerCase()}-hasil-opname.csv`,
      ["SKU", "Produk", "Batch", "Kedaluwarsa", "Qty Sistem", "Qty Fisik", "Selisih", "Alasan", "Catatan"],
      items.map((it) => {
        const sys = it.system_qty_at_submit ?? it.system_qty_snapshot;
        const diff = it.physical_qty === null ? "" : String(it.physical_qty - sys);
        return [
          it.sku,
          it.product_name,
          it.batch_no,
          it.expiry_date,
          String(sys),
          it.physical_qty === null ? "" : String(it.physical_qty),
          diff,
          it.reason ?? "",
          it.note ?? "",
        ];
      })
    );
  }

  return (
    <div className="flex flex-wrap gap-2 no-print">
      <button type="button" onClick={downloadBlindSheet} className="pill-ghost text-xs">
        Lembar Hitung (CSV)
      </button>
      <button type="button" onClick={downloadResult} className="pill-ghost text-xs">
        Ekspor Hasil (CSV)
      </button>
    </div>
  );
}
