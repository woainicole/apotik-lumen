# Apotik Lumen

Demo e-commerce apotek: katalog obat, resep, checkout, pengiriman kurir, stok batch/FEFO, opname, dan laporan. Dibangun dengan **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS**, dan **Supabase** (Postgres + Auth + Storage + Realtime).

> Data dan pembayaran **fiktif**. Bukan pengganti layanan apotek atau nasihat medis.

## Peran

| Peran | Area | Ringkas |
|---|---|---|
| `CUSTOMER` | publik | katalog, keranjang, checkout, resep, pesanan, notifikasi |
| `KURIR` | `/kurir` | tugas antar, bukti kirim, gagal kirim |
| `PEGAWAI` | `/pegawai` | antrean pesanan, verifikasi resep, stok, opname, laporan |
| `ADMIN` | `/admin` | pengguna, master data, pengaturan, audit, override |

## Setup

1. **Node 20+** dan npm.
2. Salin environment:
   ```bash
   cp .env.example .env.local
   ```
   Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` dari dashboard Supabase (Settings → API).
3. Pasang dependency:
   ```bash
   npm install
   ```
4. Terapkan migrasi ke project Supabase (urutan wajib):
   ```bash
   supabase link --project-ref <project-ref>
   supabase db push
   ```
   Atau jalankan file `supabase/migrations/0001…0008` berurutan lewat SQL Editor.
5. Seed data demo:
   ```bash
   npm run seed
   ```
6. Jalankan:
   ```bash
   npm run dev
   ```

## Akun demo

Semua memakai password `Demo1234!`:

| Peran | Email |
|---|---|
| Customer | `customer@lumen.test` |
| Customer 2 | `customer2@lumen.test` |
| Pegawai | `pegawai@lumen.test` |
| Kurir | `kurir@lumen.test` |
| Kurir 2 | `kurir2@lumen.test` |
| Admin | `admin@lumen.test` |

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | server pengembangan |
| `npm run build` | build produksi |
| `npm test` | unit test Vitest |
| `npm run seed` | isi data demo (idempoten) |
| `npm run e2e` | alur kritis end-to-end terhadap Supabase live |

## Arsitektur singkat

- **Logika bisnis hanya di Postgres** (`supabase/migrations`): alokasi FEFO, pembuatan pesanan, state machine status, pembayaran, opname, laporan, dan RPC admin. TypeScript hanya memanggil RPC dan menampilkan data.
- **RLS default-deny** di semua tabel; `service_role` hanya dipakai di `lib/supabase/admin.ts` dan script server.
- **Guard trigger** menolak update langsung `orders.status`, `courier_id`, `stock_batches.quantity`, `profiles.role/is_active`, dan kolom notifikasi selain status baca.
- **Keranjang guest** disimpan di `localStorage` (`lumen_cart`) lalu digabung ke database saat login.

### Alur status pesanan

```
PENDING_PAYMENT → AWAITING_REVIEW → PROCESSING → PACKED → ASSIGNED
                → PICKED_UP → ON_DELIVERY → DELIVERED
                                  ↘ DELIVERY_FAILED
PENDING_PAYMENT / AWAITING_REVIEW → CANCELLED
```

## Struktur folder

```
app/                  rute App Router (public, pegawai, kurir, admin, api)
components/           UI, domain, layout, admin, staff, kurir
lib/                  auth, queries, actions, format, laporan, supabase client
supabase/migrations/  0001 schema → 0008 (admin, laporan, anon_is_staff)
scripts/              seed.ts, e2e.ts
tests/                unit + RLS (live, di-skip tanpa env)
```

## Asumsi & keputusan

- Next.js 15 + React 19 (kompatibel Node terbaru); Tailwind v3 dengan `tailwind.config.ts` eksplisit.
- Foto produk demo memakai **SVG placeholder** yang diunggah ke bucket `product-images`; bucket diizinkan menerima `image/svg+xml` untuk demo. Upload pengguna tetap dikompres ke WebP ≤1200px, maksimal 5 foto.
- Pembayaran transfer manual memakai rekening demo dari tabel `settings`; pembayaran simulasi tidak menghubungi gateway nyata.
- Zona ongkir berbasis `district` (kecamatan); kecamatan tanpa zona memakai ongkir default. Gratis ongkir dihitung dari subtotal.
- Ekspor laporan memakai ExcelJS dan mencatat `REPORT_EXPORT` di `audit_logs`.
- Halaman admin untuk pesanan/resep/stok/produk/opname/laporan mengalihkan ke layar pegawai yang sama agar tidak ada duplikasi UI; kontrol khusus admin (pengguna, master, pengaturan, audit) punya halaman sendiri.
