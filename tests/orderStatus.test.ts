import { describe, expect, it } from "vitest";
import { ORDER_STATUS_LABEL, paymentLabel, rxLabel, statusTone } from "../lib/orderStatus";

describe("order status", () => {
  it("labels every status in Indonesian", () => {
    expect(ORDER_STATUS_LABEL.DELIVERED).toBe("Diterima");
    expect(ORDER_STATUS_LABEL.PENDING_PAYMENT).toBe("Menunggu Pembayaran");
  });

  it("assigns tones", () => {
    expect(statusTone("DELIVERED")).toBe("ok");
    expect(statusTone("CANCELLED")).toBe("danger");
    expect(statusTone("ON_DELIVERY")).toBe("dark");
  });

  it("formats payment and prescription labels", () => {
    expect(paymentLabel("COD", "UNPAID")).toBe("COD · Belum dibayar");
    expect(rxLabel("PENDING")).toContain("menunggu verifikasi");
  });
});
