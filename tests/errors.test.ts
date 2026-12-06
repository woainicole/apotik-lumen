import { describe, expect, it } from "vitest";
import { mapRpcError } from "../lib/errors";

describe("mapRpcError", () => {
  it("maps known error codes to Indonesian messages", () => {
    expect(mapRpcError("STOK_TIDAK_CUKUP")).toBe("Stok tidak mencukupi");
    expect(mapRpcError("AKSES_DITOLAK: hanya admin")).toBe("Anda tidak memiliki akses: hanya admin");
  });

  it("keeps unknown messages untouched", () => {
    expect(mapRpcError("SOMETHING_ELSE")).toBe("SOMETHING_ELSE");
  });

  it("maps stock and order guard errors", () => {
    expect(mapRpcError("ORDER_STATUS_DIRECT_UPDATE")).toContain("proses resmi");
    expect(mapRpcError("STOCK_DIRECT_UPDATE")).toContain("proses resmi");
  });
});
