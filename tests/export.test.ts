import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { REPORTS } from "../lib/reports";
import { buildCsv, buildXlsx, canExportReport } from "../lib/reportExport";
import { hasLiveEnv, signInAs } from "./helpers/env";

describe("ekspor laporan (unit)", () => {
  it("menegakkan hak akses peran per laporan", () => {
    expect(canExportReport("CUSTOMER", REPORTS.stock)).toBe(false);
    expect(canExportReport("KURIR", REPORTS.orders)).toBe(false);
    expect(canExportReport(null, REPORTS.orders)).toBe(false);

    // Pegawai ditolak pada laporan khusus admin (R1 & R7)
    expect(canExportReport("PEGAWAI", REPORTS.sales)).toBe(false);
    expect(canExportReport("PEGAWAI", REPORTS.courier)).toBe(false);
    expect(canExportReport("PEGAWAI", REPORTS.orders)).toBe(true);
    expect(canExportReport("PEGAWAI", REPORTS.stock)).toBe(true);

    expect(canExportReport("ADMIN", REPORTS.sales)).toBe(true);
    expect(canExportReport("ADMIN", REPORTS.courier)).toBe(true);
  });

  it("menghasilkan CSV UTF-8 BOM dengan kolom benar dan angka uang mentah", () => {
    const rows = [
      { period: "2026-12-01", order_count: 2, items_sold: 5, subtotal: 50000, shipping_fee: 10000, discount: 0, total: 60000 },
    ];
    const csv = buildCsv(REPORTS.sales, rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("Tanggal,Pesanan,Item terjual,Subtotal,Ongkir,Diskon,Total");
    expect(lines[1]).toBe("2026-12-01,2,5,50000,10000,0,60000");
  });

  it("menghasilkan XLSX dengan sheet Ringkasan & Data serta total cocok", async () => {
    const rows = [
      { period: "2026-12-01", order_count: 2, items_sold: 5, subtotal: 50000, shipping_fee: 10000, discount: 0, total: 60000 },
      { period: "2026-12-02", order_count: 1, items_sold: 3, subtotal: 30000, shipping_fee: 0, discount: 0, total: 30000 },
    ];
    const buf = await buildXlsx(REPORTS.sales, rows, { from: "2026-12-01", to: "2026-12-02" });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as never);

    expect(wb.worksheets.map((w) => w.name)).toEqual(["Ringkasan", "Data"]);
    const dataSheet = wb.getWorksheet("Data")!;
    expect(dataSheet.rowCount).toBe(3); // 1 header + 2 rows
    expect(dataSheet.getRow(1).getCell(7).value).toBe("Total");
    const exportedSum = Number(dataSheet.getRow(2).getCell(7).value) + Number(dataSheet.getRow(3).getCell(7).value);
    expect(exportedSum).toBe(90000);
  });
});

describe.skipIf(!hasLiveEnv)("ekspor laporan konsistensi & RBAC (live Supabase)", () => {
  it("total ekspor CSV/XLSX sama dengan preview RPC dan pegawai ditolak di R1/R7", async () => {
    const [adminUser, staff] = await Promise.all([signInAs("admin@lumen.test"), signInAs("pegawai@lumen.test")]);
    try {
      const to = new Date().toISOString().slice(0, 10);
      const from = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

      const deniedR1 = await staff.rpc("report_sales", { p_from: from, p_to: to });
      expect(deniedR1.error?.message).toContain("AKSES_DITOLAK");
      const deniedR7 = await staff.rpc("report_courier", { p_from: from, p_to: to });
      expect(deniedR7.error?.message).toContain("AKSES_DITOLAK");

      const preview = await adminUser.rpc("report_sales", { p_from: from, p_to: to });
      expect(preview.error).toBeNull();
      const rows = (preview.data ?? []) as Record<string, unknown>[];
      const previewTotal = rows.reduce((s, r) => s + Number(r.total ?? 0), 0);

      const csv = buildCsv(REPORTS.sales, rows);
      const csvRows = csv.slice(1).split("\r\n").slice(1).filter(Boolean);
      expect(csvRows).toHaveLength(rows.length);
      const csvTotal = csvRows.reduce((s, line) => s + Number(line.split(",")[6] ?? 0), 0);
      expect(csvTotal).toBe(previewTotal);

      const xlsxBuf = await buildXlsx(REPORTS.sales, rows, { from, to });
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(xlsxBuf as never);
      const sheet = wb.getWorksheet("Data")!;
      let xlsxTotal = 0;
      for (let r = 2; r <= sheet.rowCount; r++) {
        xlsxTotal += Number(sheet.getRow(r).getCell(7).value ?? 0);
      }
      expect(xlsxTotal).toBe(previewTotal);
    } finally {
      await Promise.allSettled([adminUser.auth.signOut(), staff.auth.signOut()]);
    }
  }, 30_000);
});
