/**
 * Ubah nomor telepon Indonesia ke format internasional tanpa "+" untuk link wa.me.
 * 08123456789 -> 628123456789 | +62 812-3456-789 -> 628123456789 | 8123456789 -> 628123456789
 * Mengembalikan null bila nomor kosong atau terlalu pendek untuk dianggap nomor valid.
 */
export function toWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("62")) {
    // sudah format internasional; buang "0" nyasar setelah kode negara (mis. 620812...)
    digits = "62" + digits.slice(2).replace(/^0+/, "");
  } else if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

export function whatsAppLink(raw: string | null | undefined, text?: string): string | null {
  const num = toWhatsAppNumber(raw);
  if (!num) return null;
  return `https://wa.me/${num}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
