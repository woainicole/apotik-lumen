import { describe, expect, it } from "vitest";
import { REPORTS, REPORT_LIST, isReportKey } from "../lib/reports";

describe("report registry", () => {
  it("contains eight reports", () => {
    expect(REPORT_LIST).toHaveLength(8);
  });

  it("guards unknown keys", () => {
    expect(isReportKey("sales")).toBe(true);
    expect(isReportKey("unknown")).toBe(false);
    expect(isReportKey(undefined)).toBe(false);
  });

  it("marks admin-only reports", () => {
    expect(REPORTS.sales.adminOnly).toBe(true);
    expect(REPORTS.courier.adminOnly).toBe(true);
    expect(REPORTS.stock.adminOnly).toBe(false);
  });

  it("defines columns for every report", () => {
    for (const report of REPORT_LIST) {
      expect(report.columns.length).toBeGreaterThan(0);
      expect(report.rpc).toMatch(/^report_/);
    }
  });
});
