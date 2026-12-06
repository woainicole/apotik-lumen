import { describe, it, expect } from "vitest";
import { toWhatsAppNumber, whatsAppLink } from "@/lib/phone";

describe("toWhatsAppNumber", () => {
  it("mengubah 08xx ke 62xx", () => {
    expect(toWhatsAppNumber("081234567890")).toBe("6281234567890");
  });
  it("membersihkan spasi, strip, dan tanda +", () => {
    expect(toWhatsAppNumber("+62 812-3456-7890")).toBe("6281234567890");
    expect(toWhatsAppNumber("0812 3456 7890")).toBe("6281234567890");
  });
  it("menerima nomor tanpa 0 di depan dan awalan 62 yang sudah benar", () => {
    expect(toWhatsAppNumber("81234567890")).toBe("6281234567890");
    expect(toWhatsAppNumber("6281234567890")).toBe("6281234567890");
  });
  it("membuang 0 nyasar setelah kode negara", () => {
    expect(toWhatsAppNumber("+6208123456789")).toBe("628123456789");
  });
  it("mengembalikan null untuk nomor kosong atau terlalu pendek", () => {
    expect(toWhatsAppNumber("")).toBeNull();
    expect(toWhatsAppNumber(null)).toBeNull();
    expect(toWhatsAppNumber("0812")).toBeNull();
  });
});

describe("whatsAppLink", () => {
  it("membentuk link wa.me dengan teks ter-encode", () => {
    expect(whatsAppLink("0812345678901", "Halo & salam")).toBe(
      "https://wa.me/62812345678901?text=Halo%20%26%20salam"
    );
  });
  it("null bila nomor tidak valid", () => {
    expect(whatsAppLink("abc")).toBeNull();
  });
});
