import ExcelJS from "exceljs";
import type { ReportColumn, ReportDef } from "./reports";

/** Peran yang boleh mengekspor laporan. Dipakai route & tes. */
export function canExportReport(role: string | null | undefined, def: ReportDef) {
  if (role !== "PEGAWAI" && role !== "ADMIN") return false;
  return !def.adminOnly || role === "ADMIN";
}

export function cellText(value: unknown, col: ReportColumn): string {
  if (value === null || value === undefined) return "";
  if (col.kind === "money") return String(Number(value));
  if (col.kind === "datetime") return new Date(String(value)).toISOString();
  if (col.kind === "date") return String(value).slice(0, 10);
  return String(value);
}

export function csvEscape(value: string) {
  if (/[",\n\r;]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** CSV UTF-8 dengan BOM agar Excel membaca karakter Indonesia dengan benar. */
export function buildCsv(def: ReportDef, rows: Record<string, unknown>[]) {
  const lines = [
    def.columns.map((c) => csvEscape(c.label)).join(","),
    ...rows.map((row) => def.columns.map((c) => csvEscape(cellText(row[c.key], c))).join(",")),
  ];
  return "\uFEFF" + lines.join("\r\n");
}

export type ExportPeriod = { from?: string | null; to?: string | null };

/** Workbook XLSX: sheet Ringkasan + Data, header tebal, freeze, format angka. */
export async function buildXlsx(
  def: ReportDef,
  rows: Record<string, unknown>[],
  period: ExportPeriod = {}
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Apotik Lumen";
  wb.created = new Date();

  const summary = wb.addWorksheet("Ringkasan");
  summary.columns = [
    { header: "Laporan", key: "label", width: 32 },
    { header: "Kode", key: "code", width: 10 },
    { header: "Periode", key: "period", width: 28 },
    { header: "Jumlah baris", key: "rows", width: 14 },
    { header: "Diekspor", key: "exported", width: 24 },
  ];
  summary.addRow({
    label: def.label,
    code: def.code,
    period: def.range ? `${period.from ?? ""} s/d ${period.to ?? ""}` : "Snapshot saat ini",
    rows: rows.length,
    exported: new Date().toLocaleString("id-ID"),
  });
  summary.getRow(1).font = { bold: true };
  summary.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCDD71" } };

  const sheet = wb.addWorksheet("Data");
  sheet.columns = def.columns.map((c) => ({
    header: c.label,
    key: c.key,
    width: Math.min(42, Math.max(12, c.label.length + 6)),
  }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F4EF" } };
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  for (const row of rows) {
    const values: Record<string, unknown> = {};
    for (const c of def.columns) {
      const raw = row[c.key];
      if (raw === null || raw === undefined) values[c.key] = null;
      else if (c.kind === "datetime") values[c.key] = new Date(String(raw));
      else if (c.kind === "date") values[c.key] = new Date(String(raw).slice(0, 10));
      else if (c.kind === "number" || c.kind === "money") values[c.key] = Number(raw);
      else values[c.key] = String(raw);
    }
    const added = sheet.addRow(values);
    def.columns.forEach((c, idx) => {
      const cell = added.getCell(idx + 1);
      if (c.kind === "money" || c.kind === "number") cell.numFmt = "#,##0";
      if (c.kind === "date") cell.numFmt = "yyyy-mm-dd";
      if (c.kind === "datetime") cell.numFmt = "yyyy-mm-dd hh:mm";
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
