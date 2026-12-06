/** Semua uang di aplikasi ini adalah integer rupiah. */
export function formatRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "Rp 0";
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const digits = Math.abs(rounded).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}Rp ${grouped}`;
}

/** Format tanpa awalan "Rp", untuk kolom tabel. */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "0";
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function getPublicSalePrice(salePrice: number, _costPrice: number | null | undefined): number {
  return salePrice;
}

export function parseRupiah(input: string): number {
  const cleaned = input.replace(/[^\d-]/g, "");
  const n = Number.parseInt(cleaned, 10);
  return Number.isNaN(n) ? 0 : n;
}
