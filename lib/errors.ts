export function mapRpcError(message: string): string {
  const key = message.split(":")[0];
  const map: Record<string, string> = {
    STOK_TIDAK_CUKUP: "Stok tidak mencukupi",
    RESEP_WAJIB: "Resep dokter wajib diunggah untuk obat keras",
    MELEBIHI_BATAS_KERAS: "Jumlah obat keras melebihi batas",
    ALAMAT_TIDAK_DITEMUKAN: "Alamat pengiriman tidak ditemukan",
    KERANJANG_KOSONG: "Keranjang masih kosong",
    AKSES_DITOLAK: "Anda tidak memiliki akses",
    TIDAK_BISA_BATAL: "Pesanan tidak dapat dibatalkan pada tahap ini",
    TRANSISI_ILEGAL: "Perubahan status tidak diizinkan",
    RESEP_BELUM_DISETUJUI: "Resep belum disetujui",
    RESEP_TIDAK_VALID: "Resep tidak valid",
    KURIR_WAJIB: "Pilih kurir terlebih dahulu",
    KURIR_TIDAK_VALID: "Kurir tidak valid atau tidak aktif",
    PENERIMA_WAJIB: "Nama penerima wajib diisi",
    ALASAN_GAGAL_WAJIB: "Alasan gagal wajib diisi",
    ALASAN_WAJIB: "Alasan wajib diisi",
    STATUS_TIDAK_VALID: "Status pesanan tidak sesuai",
    METODE_TIDAK_VALID: "Metode pembayaran tidak sesuai",
    PESANAN_TIDAK_DITEMUKAN: "Pesanan tidak ditemukan",
    SESI_TIDAK_DITEMUKAN: "Sesi opname tidak ditemukan",
    SESI_TERKUNCI: "Sesi sudah dikunci",
    SESI_GANDA: "Batch sudah tercakup di sesi opname aktif",
    SESI_KOSONG: "Sesi tidak memiliki item",
    BELUM_LENGKAP: "Masih ada item yang belum diisi",
    DRIFT_PERLU_KONFIRMASI: "Stok berubah sejak snapshot — konfirmasi ulang diperlukan",
    STOK_NEGATIF: "Stok tidak boleh negatif",
    BATCH_TIDAK_DITEMUKAN: "Batch tidak ditemukan",
    QTY_INVALID: "Jumlah tidak valid",
    EXPIRED_INVALID: "Tanggal kedaluwarsa tidak valid",
    CAKUPAN_TIDAK_VALID: "Cakupan opname tidak valid",
    ITEM_TIDAK_VALID: "Item opname tidak valid",
    ORDER_STATUS_DIRECT_UPDATE: "Status hanya boleh diubah lewat proses resmi",
    STOCK_DIRECT_UPDATE: "Stok hanya boleh diubah lewat proses resmi",
  };
  for (const [k, v] of Object.entries(map)) {
    if (key === k) {
      const detail = message.includes(":") ? message.slice(message.indexOf(":") + 1).trim() : "";
      return detail ? `${v}: ${detail}` : v;
    }
  }
  return message;
}
