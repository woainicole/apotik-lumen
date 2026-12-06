export type ReportKey =
  | "sales"
  | "orders"
  | "top_products"
  | "stock"
  | "expiry"
  | "opname"
  | "courier"
  | "movements";

export type ReportColumn = {
  key: string;
  label: string;
  kind?: "date" | "datetime" | "money" | "number" | "text";
};

export type ReportDef = {
  key: ReportKey;
  code: string;
  label: string;
  description: string;
  rpc: string;
  adminOnly: boolean;
  range: boolean;
  columns: ReportColumn[];
};

export const REPORTS: Record<ReportKey, ReportDef> = {
  sales: {
    key: "sales",
    code: "R1",
    label: "Penjualan Harian",
    description: "Rekap omzet, jumlah pesanan, dan item terjual per hari.",
    rpc: "report_sales",
    adminOnly: true,
    range: true,
    columns: [
      { key: "period", label: "Tanggal", kind: "date" },
      { key: "order_count", label: "Pesanan", kind: "number" },
      { key: "items_sold", label: "Item terjual", kind: "number" },
      { key: "subtotal", label: "Subtotal", kind: "money" },
      { key: "shipping_fee", label: "Ongkir", kind: "money" },
      { key: "discount", label: "Diskon", kind: "money" },
      { key: "total", label: "Total", kind: "money" },
    ],
  },
  orders: {
    key: "orders",
    code: "R2",
    label: "Daftar Pesanan",
    description: "Semua pesanan pada rentang tanggal beserta status dan kurir.",
    rpc: "report_orders",
    adminOnly: false,
    range: true,
    columns: [
      { key: "code", label: "Kode" },
      { key: "created_at", label: "Dibuat", kind: "datetime" },
      { key: "customer", label: "Customer" },
      { key: "status", label: "Status" },
      { key: "payment_method", label: "Metode" },
      { key: "payment_status", label: "Bayar" },
      { key: "total", label: "Total", kind: "money" },
      { key: "courier", label: "Kurir" },
    ],
  },
  top_products: {
    key: "top_products",
    code: "R3",
    label: "Produk Terlaris",
    description: "Peringkat produk berdasarkan kuantitas terjual.",
    rpc: "report_top_products",
    adminOnly: false,
    range: true,
    columns: [
      { key: "rank", label: "#", kind: "number" },
      { key: "sku", label: "SKU" },
      { key: "name", label: "Produk" },
      { key: "category", label: "Kategori" },
      { key: "qty_sold", label: "Terjual", kind: "number" },
      { key: "revenue", label: "Omzet", kind: "money" },
      { key: "order_count", label: "Pesanan", kind: "number" },
    ],
  },
  stock: {
    key: "stock",
    code: "R4",
    label: "Stok Saat Ini",
    description: "Stok total, stok layak jual, status, dan nilai persediaan.",
    rpc: "report_stock",
    adminOnly: false,
    range: false,
    columns: [
      { key: "sku", label: "SKU" },
      { key: "name", label: "Produk" },
      { key: "category", label: "Kategori" },
      { key: "total_qty", label: "Total", kind: "number" },
      { key: "sellable_qty", label: "Layak jual", kind: "number" },
      { key: "reorder_level", label: "Reorder", kind: "number" },
      { key: "status", label: "Status" },
      { key: "stock_value", label: "Nilai stok", kind: "money" },
    ],
  },
  expiry: {
    key: "expiry",
    code: "R5",
    label: "Batch & Kedaluwarsa",
    description: "Batch dengan stok tersisa dan tanggal kedaluwarsa.",
    rpc: "report_expiry",
    adminOnly: false,
    range: true,
    columns: [
      { key: "sku", label: "SKU" },
      { key: "name", label: "Produk" },
      { key: "batch_no", label: "Batch" },
      { key: "quantity", label: "Qty", kind: "number" },
      { key: "expiry_date", label: "Kedaluwarsa", kind: "date" },
      { key: "days_left", label: "Sisa hari", kind: "number" },
    ],
  },
  opname: {
    key: "opname",
    code: "R6",
    label: "Riwayat Opname",
    description: "Selisih hitung fisik per batch pada sesi opname.",
    rpc: "report_opname",
    adminOnly: false,
    range: true,
    columns: [
      { key: "session_code", label: "Sesi" },
      { key: "session_date", label: "Tanggal", kind: "datetime" },
      { key: "employee", label: "Pegawai" },
      { key: "product", label: "Produk" },
      { key: "batch_no", label: "Batch" },
      { key: "system_qty", label: "Sistem", kind: "number" },
      { key: "physical_qty", label: "Fisik", kind: "number" },
      { key: "diff", label: "Selisih", kind: "number" },
      { key: "reason", label: "Alasan" },
      { key: "status", label: "Status" },
    ],
  },
  courier: {
    key: "courier",
    code: "R7",
    label: "Performa Kurir",
    description: "Jumlah terkirim, gagal, rata-rata waktu antar, dan COD.",
    rpc: "report_courier",
    adminOnly: true,
    range: true,
    columns: [
      { key: "courier", label: "Kurir" },
      { key: "delivered", label: "Terkirim", kind: "number" },
      { key: "failed", label: "Gagal", kind: "number" },
      { key: "avg_minutes", label: "Rata-rata (menit)", kind: "number" },
      { key: "cod_total", label: "COD", kind: "money" },
    ],
  },
  movements: {
    key: "movements",
    code: "R8",
    label: "Mutasi Stok",
    description: "Ledger seluruh perubahan stok pada rentang tanggal.",
    rpc: "report_movements",
    adminOnly: false,
    range: true,
    columns: [
      { key: "created_at", label: "Waktu", kind: "datetime" },
      { key: "sku", label: "SKU" },
      { key: "product", label: "Produk" },
      { key: "batch_no", label: "Batch" },
      { key: "type", label: "Tipe" },
      { key: "qty_change", label: "Perubahan", kind: "number" },
      { key: "ref_type", label: "Referensi" },
      { key: "actor", label: "Aktor" },
    ],
  },
};

export const REPORT_LIST = Object.values(REPORTS);

export function isReportKey(value: string | undefined | null): value is ReportKey {
  return !!value && Object.prototype.hasOwnProperty.call(REPORTS, value);
}
