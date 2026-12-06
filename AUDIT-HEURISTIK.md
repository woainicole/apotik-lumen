# Audit 10 Heuristik Nielsen — Apotik Lumen

Tanggal: 5 Des 2026
Metode: tinjauan kode statis (tanpa menjalankan aplikasi), memakai skill `nielsen-usability-heuristics`,
`ux-heuristics` (+ `audit-template`, `wcag-checklist`) dari folder `.agents/skills`.

> **Batasan jujur:** audit ini membaca kode, bukan menjalankan aplikasi. `npm run build`, `npm test`, dan uji
> manual belum dijalankan oleh auditor. Semua perbaikan di bawah **wajib diverifikasi** dengan langkah di bagian akhir.

## Skill yang dipakai

| Skill | Fungsi untuk audit ini |
|---|---|
| `nielsen-usability-heuristics` | Checklist 10 heuristik + pertanyaan review per heuristik |
| `ux-heuristics` | Skala severity 0-4, Trunk Test, Quick Diagnostic, dark patterns, WCAG |
| `ux-heuristics/references/audit-template.md` | Format laporan per layar |
| `web-design-guidelines` | Cek aturan UI Vercel (perlu internet untuk fetch aturan terbaru) |
| `impeccable` (`reference/audit.md`, `critique.md`) | Audit kualitas visual/teknis lanjutan (belum dijalankan) |
| `ponytail-audit` | Audit repo: bug, risiko, skala, tes yang kurang (belum dijalankan) |
| `vercel-react-best-practices` | Performa React/Next (belum dijalankan) |
| `verification-before-completion` | Disiplin: jangan klaim selesai sebelum diverifikasi |

## Bug: customer tidak bisa logout

**Penyebab utama:** di menu mobile (`HeaderClient.tsx`), tombol "Keluar" punya `onClick={() => setOpen(false)}`.
Handler itu menutup panel dan membuang `<form>` dari DOM sebelum browser sempat men-submit, sehingga
`logoutAction` tidak pernah terpanggil. Terjadi di layar < 768px (termasuk jendela sempit).

**Perbaikan:**
1. `components/layout/HeaderClient.tsx`: hapus `onClick` pada tombol submit.
2. `lib/actions/auth.ts`: `logoutAction` memakai `signOut({ scope: "local" })`, menghapus paksa cookie `sb-*`
   bila `signOut` gagal, `revalidatePath("/", "layout")`, lalu redirect ke `/login?loggedout=1`.
3. `app/(public)/login/page.tsx`: tampilkan pesan "Anda sudah keluar".

## Hasil per heuristik

Severity: 0 bukan masalah, 1 kosmetik, 2 minor, 3 major, 4 katastrofik.

| # | Heuristik | Status | Temuan | Sev | Tindakan |
|---|---|---|---|---|---|
| 1 | Visibilitas status sistem | Baik, 1 perbaikan | Logout gagal tanpa umpan balik; tidak ada konfirmasi setelah keluar. Loading/skeleton, toast, dan Realtime sudah ada. | 4 | **Diperbaiki** (bug logout + pesan "sudah keluar") |
| 2 | Cocok dengan dunia nyata | Cukup | Istilah internal "FEFO" tampil di checkout; ikon notifikasi "◔" ambigu. | 2 | **Diperbaiki** (teks diganti, ikon lonceng SVG) |
| 3 | Kontrol & kebebasan user | Ada celah | Tidak ada "Lupa password"; hapus dari keranjang tanpa urungkan. | 3 | **Backlog** |
| 4 | Konsistensi & standar | Cukup | Tautan mati `href="#"` (Instagram/Tentang/Bantuan); penanda tab aktif beda antara desktop & mobile; `window.confirm` bawaan browser tidak selaras dengan desain. | 2 | **Diperbaiki** (tautan, penanda aktif); confirm → backlog |
| 5 | Pencegahan error | Cukup | Hapus alamat tanpa konfirmasi; aturan password baru terlihat setelah error. | 2 | **Diperbaiki** (konfirmasi hapus, hint + `minLength`) |
| 6 | Kenali, jangan ingat | Baik | Opsi terlihat, alamat/metode bayar terpilih otomatis. Aturan password kini tampil di muka. | 1 | **Diperbaiki** |
| 7 | Fleksibilitas & efisiensi | Cukup | Tanpa pintasan keyboard; tombol tampilkan password belum ada. Untuk demo akademik dapat diterima. | 1 | Backlog (P3) |
| 8 | Estetika & minimalis | Baik | Hierarki jelas, tile konsisten. Checkbox "saya paham demo" menambah friksi. | 1 | Catatan |
| 9 | Pulihkan dari error | Ada celah | `app/error.tsx` menampilkan `error.message` mentah; error checkout hanya di toast 4 detik; error unggah resep digeneralisasi. | 3 | **Diperbaiki** |
| 10 | Bantuan & dokumentasi | Belum terpenuhi | Tidak ada halaman bantuan; tautan "Bantuan" menuju `#`. | 3 | **Diperbaiki** (halaman `/bantuan` + FAQ + tautan footer/header) |

Tambahan aksesibilitas (WCAG 2.4.1 / 4.1.2): tautan **"Lewati ke konten utama"** di layout root,
`id="konten"` di shell dashboard, `aria-current="page"` pada navigasi dashboard.

## Backlog (belum dikerjakan)

1. **Lupa password mandiri** (`resetPasswordForEmail` + halaman `/lupa-password` dan `/reset-password`). Sampai ada, `/bantuan` mengarahkan ke kontak admin.
2. Ganti `window.confirm` dengan komponen Modal di desain sistem; beri **Urungkan** pada hapus item keranjang.
3. Tombol "Tampilkan password" di form login/daftar.
4. Halaman yang **belum diaudit**: detail produk, detail pesanan, notifikasi, kurir, seluruh halaman pegawai/admin (opname, stok, laporan), landing/hero, migrasi RLS. Jalankan `ux-heuristics` per layar dan `ponytail-audit` untuk sisi backend.
5. Migrasi: nomor **0007 hilang** (0006 → 0008). Pastikan memang disengaja, atau database baru akan tidak lengkap.
6. `supabase/config.toml` tidak ada (hanya `.temp`); `supabase start` lokal butuh `supabase init`. Proyek ini memakai Supabase hosted sehingga belum mendesak.

## Keamanan (perlu perhatian)

- Tidak ada `.gitignore` di root. Bila folder ini pernah di-push ke GitHub, `.env.local` (berisi `SUPABASE_SERVICE_ROLE_KEY`) ikut bocor. Buat `.gitignore` yang memuat `.env*.local`, `node_modules`, `.next`.
- Halaman `/login` menampilkan akun & password demo secara publik. Hapus sebelum dipakai di luar demo.
- Bila isi `.env.local` pernah dibagikan (screenshot, chat), **rotate** service role key di dashboard Supabase.

## Cara memverifikasi perbaikan

```bash
npm run build          # pastikan tidak ada error TypeScript/ESLint
npm test               # unit test Vitest
npm run dev
```

Uji manual:
1. Login `customer@lumen.test` / `Demo1234!` di lebar jendela **< 768px**, buka menu ☰, tekan **Keluar**. Harus mendarat di `/login` dengan pesan hijau "Anda sudah keluar".
2. Ulangi di lebar desktop (tombol Keluar di header).
3. Setelah keluar, tekan tombol Back lalu buka `/pesanan`. Harus diarahkan ke `/login`.
4. Buka `/bantuan`, klik tiap topik; cek tautan "Bantuan" di header dan footer.
5. Tab dari awal halaman: tautan "Lewati ke konten utama" harus muncul.
6. Checkout tanpa mencentang pernyataan demo: pesan error merah harus tampil di dekat tombol dan tidak hilang sendiri.
7. Hapus alamat: harus ada dialog konfirmasi.
