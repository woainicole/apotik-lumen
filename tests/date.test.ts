import { describe, expect, it } from "vitest";
import { daysUntil, formatDate, formatDateTime, formatTime, isoDate, timeAgo } from "../lib/date";

describe("formatDate", () => {
  it("formats in Indonesian with Asia/Jakarta timezone", () => {
    expect(formatDate("2026-12-04T03:00:00.000Z")).toBe("4 Des 2026");
  });

  it("returns em dash for invalid input", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("not-a-date")).toBe("—");
  });
});

describe("formatDateTime", () => {
  it("includes Jakarta local time", () => {
    expect(formatDateTime("2026-12-04T03:05:00.000Z")).toBe("4 Des 2026, 10:05");
  });
});

describe("formatTime", () => {
  it("returns hour and minute only", () => {
    expect(formatTime("2026-12-04T03:05:00.000Z")).toBe("10:05");
  });
});

describe("timeAgo", () => {
  it("returns a human readable relative time", () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3_600_000).toISOString();
    expect(timeAgo(twoHoursAgo)).toBe("2 jam lalu");
  });
});

describe("isoDate", () => {
  it("formats as YYYY-MM-DD", () => {
    expect(isoDate(new Date("2026-12-04T03:05:00.000Z"))).toBe("2026-12-04");
  });
});

describe("daysUntil", () => {
  it("is roughly the number of days ahead", () => {
    const future = new Date(Date.now() + 10 * 86_400_000);
    expect(daysUntil(future)).toBeGreaterThanOrEqual(9);
    expect(daysUntil(future)).toBeLessThanOrEqual(10);
  });
});
