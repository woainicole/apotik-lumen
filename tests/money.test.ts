import { describe, expect, it } from "vitest";
import { formatNumber, formatRupiah, getPublicSalePrice, parseRupiah } from "../lib/money";

describe("formatRupiah", () => {
  it("formats integer rupiah with dot separators", () => {
    expect(formatRupiah(25000)).toBe("Rp 25.000");
    expect(formatRupiah(150000)).toBe("Rp 150.000");
    expect(formatRupiah(0)).toBe("Rp 0");
  });

  it("handles null and negative values", () => {
    expect(formatRupiah(null)).toBe("Rp 0");
    expect(formatRupiah(undefined)).toBe("Rp 0");
    expect(formatRupiah(-12500)).toBe("-Rp 12.500");
  });
});

describe("formatNumber", () => {
  it("groups digits without currency prefix", () => {
    expect(formatNumber(1234567)).toBe("1.234.567");
  });
});

describe("parseRupiah", () => {
  it("strips non-digit characters", () => {
    expect(parseRupiah("Rp 25.000")).toBe(25000);
    expect(parseRupiah("abc")).toBe(0);
  });
});

describe("getPublicSalePrice", () => {
  it("always uses the selling price and ignores the cost price", () => {
    expect(getPublicSalePrice(12000, 7800)).toBe(12000);
    expect(getPublicSalePrice(7800, 12000)).toBe(7800);
  });
});
