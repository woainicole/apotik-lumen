# TASKS — Apotik E-Commerce (Supabase)

Pasangan dari `PRD.md`. **PRD = apa & kenapa, TASKS = urutan kerja.** Jika ada konflik, `PRD.md` menang.

## Legenda

**Prioritas**
| Kode | Arti | Aturan |
|---|---|---|
| **P0** | Blocker — tanpa ini demo tidak bisa jalan | Wajib, kerjakan lebih dulu |
| **P1** | Wajib MVP | Wajib sebelum dianggap selesai |
| **P2** | Sebaiknya ada | Kerjakan bila P0/P1 milestone itu sudah hijau |
| **P3** | Nice-to-have | Hanya setelah semua P0–P1 selesai |

**Ukuran** (perkiraan kerja agent): **S** ≤ 2 jam · **M** ≈ 0,5–1 hari · **L** ≈ 1–2 hari
**Status:** `[ ]` belum · `[~]` dikerjakan · `[x]` selesai (agent mengubah ini sendiri)

## Cara agent memakai file ini
1. Kerjakan milestone **berurutan** (M0 → M12). Dalam milestone: **P0 → P1 → P2 → P3**, hormati kolom *Dep*.
2. Satu task = satu commit kecil: `M3-06: product photo upload`.
3. Task selesai hanya jika **Done when** terpenuhi **dan** tes terkait hijau (`npm test`, `npm run build`).
4. Logika bisnis (stok, order, opname, laporan) **hanya** di Postgres function; TypeScript memanggil & menampilkan.
5. Jangan lompat ke milestone berikutnya selama masih ada task **P0** terbuka di milestone saat ini.
6. Tulis asumsi/keputusan di `README.md` → bagian "Asumsi".

## Jalur kritis (demo minimum)
`M0 → M1 → M2 → M3 (P0) → M4 → M5 (P0) → M6 → M8 (P0) → M11-05`
Jika waktu mepet: potong **P3**, lalu **P2**, lalu M10 (visual) — **jangan** memotong M1, M2, atau tes RLS.

---

## M0 — Fondasi & Setup `P0`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M0-01 | [x] | Init Next.js 14 (App Router) + TS strict + Tailwind + ESLint/Prettier + Vitest; struktur folder PRD §5.2 | P0 | S | — | `npm run dev`, `build`, `test` jalan |
| M0-02 | [x] | Setup Supabase (hosted atau `supabase start`), `.env.example`, `lib/supabase/{client,server,admin}.ts` memakai `@supabase/ssr` | P0 | S | M0-01 | Server Component bisa query; `service_role` hanya ada di `admin.ts` server-only |
| M0-03 | [~] | Migrasi `0001`: enum + semua tabel PRD §5.4 + index + trigger `updated_at` + trigger `handle_new_user` (schema sudah terpasang; `database.types.ts` perlu CLI login/Docker) | P0 | M | M0-02 | `supabase db reset` sukses; `db:types` menghasilkan `database.types.ts` |
| M0-04 | [x] | Design tokens (CSS vars + `tailwind.config.ts`) dari PRD §10.2; `next/font` Archivo + Inter | P0 | S | M0-01 | Halaman uji memakai warna/radius/font dari token |
| M0-05 | [x] | `lib/brand.ts`, `lib/money.ts` (`formatRupiah`), util tanggal `id-ID` + unit test | P1 | S | M0-01 | `formatRupiah(25000) === "Rp 25.000"` lulus tes |
| M0-06 | [x] | Kerangka `scripts/seed.ts`: akun demo (admin API, UUID tetap) + kategori + settings + zona ongkir | P1 | M | M0-03 | `npm run seed` idempoten (2× jalan tanpa error/duplikat) |
| M0-07 | [x] | Script `db:reset`, `db:push`, `db:types`, `seed` + README awal (setup Supabase) | P1 | S | M0-06 | Orang baru bisa setup dari README |

## M1 — Auth, RBAC & RLS `P0`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M1-01 | [x] | Register/login/logout (Supabase Auth email+password), halaman `/login` `/register`, refresh sesi di middleware | P0 | M | M0-03 | Register membuat `profiles` role `CUSTOMER` otomatis |
| M1-02 | [x] | Fungsi SQL `current_role()` + `lib/rbac.ts` (`requireRole`) + redirect pasca-login per peran | P0 | S | M1-01 | Tiap peran mendarat di dashboard yang benar |
| M1-03 | [x] | Migrasi `0002`: aktifkan RLS di **semua** tabel + policy PRD §5.6 + trigger pemblokir UPDATE langsung `orders.status` / `stock_batches.quantity` | P0 | L | M1-02 | Klien anon/customer tidak bisa menulis tabel domain |
| M1-04 | [x] | Middleware route-guard per prefix (`/kurir`, `/pegawai`, `/admin`, `/checkout`…); user `is_active=false` otomatis sign-out | P0 | S | M1-02 | Akses lintas peran → redirect/403 |
| M1-05 | [x] | **Tes RLS** (`tests/rls.test.ts`): login sebagai 4 peran, uji matriks akses PRD §5.6 | P1 | M | M1-03 | Customer A tak bisa baca order B; kurir tak bisa baca order kurir lain; customer tak bisa ubah `role` sendiri |
| M1-06 | [x] | Profil: ubah nama/telepon + ubah password | P1 | S | M1-01 | Role tidak bisa diubah lewat form/klien |

## M2 — Domain Core di Postgres `P0`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M2-01 | [x] | View `v_product_stock` (stok sellable, exp > now + `safe_expiry_days`) + function `allocate_fefo(product_id, qty)` | P0 | M | M1-03 | Alokasi mengambil batch exp terdekat; batch kedaluwarsa diabaikan |
| M2-02 | [x] | RPC `create_order` (validasi stok/resep/max-qty keras, ongkir zona + free-shipping, snapshot alamat & harga, kode `LMN-YYYYMMDD-NNNN`, event, movement `SALE`) | P0 | L | M2-01 | Order terbentuk atomik; stok berkurang sesuai `allocations` |
| M2-03 | [x] | RPC `transition_order` — state machine PRD §6.1 (peran, syarat, efek stok, `order_events`, notif, audit) | P0 | L | M2-02 | Transisi ilegal → exception; cancel mengembalikan stok |
| M2-04 | [x] | RPC `pay_simulated`, `confirm_transfer`, `review_prescription`, `assign_courier` | P0 | M | M2-03 | Tiap RPC cek peran & kepemilikan |
| M2-05 | [x] | Tes domain (SQL/Vitest): semua transisi legal/ilegal, FEFO, cancel-return, stok tak negatif, ledger invarian, **checkout paralel stok terakhir** | P1 | M | M2-03 | Semua tes hijau |
| M2-06 | [x] | `cancel_expired_orders()` (PENDING_PAYMENT > 24 jam) + pemanggil (pg_cron atau lazy) | P1 | S | M2-03 | Order kedaluwarsa batal & stok kembali |
| M2-07 | [x] | RPC `receive_batch`, `adjust_stock` (movement `INBOUND`/`MANUAL_ADJUST`) | P1 | S | M2-01 | Setiap perubahan stok punya baris ledger |

## M3 — Katalog, Manajemen Produk & Foto `P0/P1`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M3-01 | [x] | Komponen UI dasar: Button/Pill, Tile (+grain), Badge, Modal, Toast, DataTable, Timeline (PRD §10.4) | P0 | M | M0-04 | Halaman `/dev/ui` menampilkan semua varian |
| M3-02 | [x] | `SiteHeader` (utility strip + nav + panel menu mobile) + footer dengan disclaimer demo | P0 | M | M3-01 | Menu: Escape/klik luar menutup; fokus ke item pertama |
| M3-03 | [x] | Katalog `/produk`: cari, filter kategori & golongan, sort (terpopuler/harga/nama/terbaru), pagination 12 | P0 | M | M3-01, M2-01 | Badge "Perlu Resep" & "Stok Habis" benar |
| M3-04 | [x] | Detail `/produk/[slug]` (komposisi, aturan pakai, peringatan, stok, qty stepper) | P0 | S | M3-03 | Tambah ke keranjang berfungsi |
| M3-05 | [x] | Pegawai: CRUD produk `/pegawai/produk` (zod, nonaktifkan, tanpa hapus permanen) | P1 | M | M1-04 | Constraint `requires_rx = KERAS` ditegakkan |
| M3-06 | [x] | **Upload foto produk** PRD §7.7: bucket `product-images` + policy, dropzone, kompres WebP ≤1200px, multi (maks 5), foto utama, urut, hapus (objek + baris) | P1 | L | M3-05 | Non-staf ditolak; tepat satu foto utama; file invalid ditolak |
| M3-07 | [x] | Placeholder tile SVG + `next/image` `remotePatterns` Supabase | P1 | S | M3-06 | Produk tanpa foto tetap rapi |
| M3-08 | [x] | Produk terkait + metadata SEO dasar | P2 | S | M3-04 | — |

## M4 — Alur Customer `P0`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M4-01 | [x] | Keranjang (DB untuk user login + guest localStorage di-merge saat login) | P0 | M | M3-04 | Qty > stok ditolak dengan pesan |
| M4-02 | [x] | Alamat CRUD + default + halaman profil | P0 | M | M1-01 | Alamat mengandung `district` untuk zona ongkir |
| M4-03 | [x] | Checkout: pilih alamat, ongkir, **upload resep** (bucket privat) bila perlu, metode bayar, disclaimer | P0 | L | M4-01, M4-02, M2-02 | Obat keras tanpa resep gagal |
| M4-04 | [x] | Halaman pembayaran simulasi (sukses/gagal), transfer manual + upload bukti, COD, halaman sukses | P0 | M | M4-03, M2-04 | Status bayar & order berubah sesuai metode |
| M4-05 | [x] | Daftar & detail pesanan (timeline `order_events`, info kurir, aksi batal sebelum `PACKED`) | P0 | M | M4-03 | Customer lain tidak bisa membuka pesanan ini |
| M4-06 | [x] | Upload ulang resep setelah ditolak | P1 | S | M4-05 | `rx_status` kembali `PENDING` |
| M4-07 | [x] | Notifikasi in-app: lonceng + badge, halaman, tandai dibaca | P1 | M | M2-03 | Badge update tanpa refresh |

## M5 — Operasional Pegawai `P0`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M5-01 | [x] | Antrean pesanan `/pegawai/pesanan`: filter status, aksi cepat, pesanan baru muncul via Realtime | P0 | M | M2-03 | Tidak perlu refresh |
| M5-02 | [x] | Verifikasi resep: viewer (signed URL 60 dtk), setujui/tolak + alasan | P0 | M | M5-01 | Order resep tak bisa ke `PROCESSING` sebelum approve |
| M5-03 | [x] | Konfirmasi transfer (lihat bukti → konfirmasi) | P0 | S | M5-01 | Status bayar → `PAID`, order → `AWAITING_REVIEW` |
| M5-04 | [x] | Proses → packing → **assign kurir** (dropdown + jumlah tugas aktif) + packing slip print | P0 | M | M5-01 | Hanya kurir aktif bisa dipilih |
| M5-05 | [x] | Stok & batch: daftar + status (aman/low/near-expiry/kedaluwarsa), barang masuk, koreksi manual, ledger per produk | P1 | M | M2-07 | Semua perubahan tercatat di ledger |

## M6 — Kurir & Tracking Realtime `P0`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M6-01 | [x] | Dashboard kurir mobile-first: tab Baru / Diantar / Riwayat + ringkasan hari ini | P0 | M | M2-04 | Target sentuh ≥ 44px; hanya tugas miliknya |
| M6-02 | [x] | Detail tugas + aksi **Ambil → Mulai antar → Selesai / Gagal**; bukti kirim (bucket `delivery-proofs`), nama penerima, alasan gagal | P0 | M | M6-01 | Tidak bisa lompat status |
| M6-03 | [x] | **Supabase Realtime** di detail pesanan customer (`order_events`, `orders`) + toast; fallback polling 15 dtk | P0 | M | M4-05 | Update tampil ≤ 3 dtk tanpa refresh |
| M6-04 | [x] | Tautan Google Maps, `tel:` penerima, total tagih COD | P1 | S | M6-02 | COD → `DELIVERED` menandai `PAID` |
| M6-05 | [x] | Pengiriman gagal → pegawai kirim ulang / batalkan (stok kembali) | P1 | S | M6-02 | Alur `DELIVERY_FAILED` lengkap |

## M7 — Stock Opname (Pegawai) `P0/P1`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M7-01 | [x] | Migrasi + RPC: `create_opname` (snapshot), `save_opname_items`, `submit_opname` (drift, threshold, apply), `approve_opname`, `reject_opname` | P0 | L | M2-07 | Apply atomik; ledger `OPNAME_ADJUST`; satu batch tak bisa ada di 2 sesi aktif |
| M7-02 | [x] | UI `/pegawai/opname`: daftar sesi + wizard buat sesi (Semua/Kategori/Produk) + tabel input fisik, selisih otomatis, alasan wajib bila selisih ≠ 0, simpan draft | P0 | L | M7-01 | Draft bisa dilanjutkan |
| M7-03 | [x] | Submit: tampilkan item `drifted` untuk konfirmasi ulang; hasil `APPLIED` / `PENDING_APPROVAL`; detail sesi read-only | P1 | M | M7-02 | Selisih dihitung terhadap stok saat submit |
| M7-04 | [x] | UI approval admin `/admin/opname` + notifikasi ke admin | P1 | S | M7-03 | Approve → `APPLIED`; reject → stok tidak berubah |
| M7-05 | [x] | Write-off batch kedaluwarsa via alasan *kedaluwarsa* (`EXPIRED_WRITEOFF`) | P1 | S | M7-03 | Batch exp hilang dari stok sellable |
| M7-06 | [x] | Tes opname (`opname.test.ts`): threshold, drift, rollback bila gagal, double-session guard, ledger invarian | P1 | M | M7-01 | Hijau |
| M7-07 | [x] | Lembar hitung (template CSV/XLSX "hitung buta") + ekspor hasil opname | P2 | S | M8-06 | File terunduh & valid |

## M8 — Dashboard, Terpopuler, Laporan & Ekspor `P0/P1`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M8-01 | [x] | SQL: `popular_products(days, lim)` + `report_sales/orders/top_products/stock/expiry/opname/courier/movements(from,to)` + index pendukung | P0 | M | M2-03, M7-01 | Hasil sesuai definisi PRD §7.5; query < 300 ms pada data seed |
| M8-02 | [x] | **Dashboard pegawai** `/pegawai`: KPI klik-able, grafik 7 hari, **top 5 terpopuler** (7/30/90), low stock, near expiry, ledger terbaru | P0 | M | M8-01 | Semua angka cocok dengan data |
| M8-03 | [x] | **Dashboard admin** `/admin`: KPI (omzet, AOV, batal %, pelanggan baru, nilai stok), grafik omzet 30 hari, status pesanan, **top 10 terpopuler**, performa kurir, daftar "perlu tindakan" | P0 | L | M8-01 | Toggle periode & urutan (qty/omzet) berfungsi |
| M8-04 | [x] | Terpopuler di landing, sort katalog, badge "Terpopuler" | P1 | S | M8-01, M3-03 | Konsisten dengan dashboard |
| M8-05 | [x] | Halaman laporan `/admin/laporan` + `/pegawai/laporan`: filter tanggal + preset, preview tabel berpaginasi, hak per peran (PRD §7.5) | P0 | M | M8-01 | Pegawai tak bisa membuka R1/R7 |
| M8-06 | [x] | **Ekspor**: `GET /api/reports/[type]/export?format=csv\|xlsx&from&to` (cek sesi+peran di server, batas 50k baris, audit log `REPORT_EXPORT`) | P0 | M | M8-05 | CSV & XLSX terunduh untuk R1–R8 sesuai hak |
| M8-07 | [x] | Kualitas ekspor: CSV UTF-8 BOM; XLSX sheet `Ringkasan`+`Data`, header tebal, freeze, auto-width, format `#,##0`, tanggal bertipe tanggal | P1 | S | M8-06 | Terbuka rapi di Excel |
| M8-08 | [x] | Tes ekspor: kolom benar, **total ekspor = total preview**, pegawai ditolak (403) untuk laporan terlarang | P1 | S | M8-06 | Hijau |
| M8-09 | [x] | PDF via print stylesheet ("Cetak / Simpan PDF") | P2 | S | M8-05 | Tampilan cetak rapi A4 |

## M9 — Kontrol Admin `P1`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M9-01 | [x] | Pengguna `/admin/pengguna`: buat akun staf/kurir (admin API di server), ubah peran, aktif/nonaktif, reset password; RPC `admin_set_role/active` | P0 | M | M1-03 | Perubahan tercatat di audit; nonaktif → langsung terblokir |
| M9-02 | [x] | Master data: kategori, zona ongkir, pengaturan (§5.4 `settings`) | P1 | M | M1-03 | Perubahan setting memengaruhi ongkir/threshold segera |
| M9-03 | [x] | Override status pesanan (alasan wajib) | P1 | S | M2-03 | Tercatat di `order_events` + `audit_logs` |
| M9-04 | [x] | Audit log viewer + filter (aktor, aksi, entitas, tanggal) | P1 | S | M2-03 | Ekspor laporan & opname muncul |

## M10 — Landing & Polish Visual `P1/P2`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M10-01 | [x] | Hero landing PRD §10.5: h1 4 baris, paragraf, CTA, **mosaik 3 kolom marquee 14.6 dtk** (klon sel via JS, kolom tengah arah berlawanan), `prefers-reduced-motion` | P1 | L | M3-01, M3-02 | Loop mulus tanpa lompatan; animasi mati bila reduced-motion |
| M10-02 | [x] | Animasi entrance sekali saat load (header turun, h1 naik per baris, mosaik masuk) + safety timeout 4 dtk | P1 | M | M10-01 | Tidak ada flash konten; skip bila reduced-motion |
| M10-03 | [x] | Section landing: kategori, **terpopuler**, cara kerja, footer | P1 | S | M8-04 | — |
| M10-04 | [x] | Shell dashboard (sidebar/tab) bergaya tile & pill konsisten untuk 3 peran staf/kurir | P2 | M | M3-01 | Konsisten dengan §10 |
| M10-05 | [ ] | Kolom ekstra untuk layar sangat lebar (`x1..x3`) | P3 | M | M10-01 | — |

## M11 — Hardening & Delivery `P0/P1`
| ID | Status | Task | Pri | Size | Dep | Done when |
|---|---|---|---|---|---|---|
| M11-01 | [x] | **Seed lengkap**: ±40 produk + foto placeholder, ±30 pesanan historis (30 hari), 1–2 sesi opname, batch near-expiry/expired, low-stock | P0 | M | M7-01, M8-01 | Dashboard, terpopuler & laporan tidak kosong |
| M11-02 | [x] | Empty / loading / error state + skeleton di semua halaman | P1 | M | M5, M6, M8 | Tidak ada layar kosong/spinner abadi |
| M11-03 | [x] | Audit aksesibilitas (fokus, kontras, aria-label nav, alt, dialog trap) | P1 | M | M10 | Sesuai PRD §10.8 |
| M11-04 | [x] | Audit responsif 375 / 768 / 1280 (tanpa scroll horizontal di body) | P1 | M | M10 | — |
| M11-05 | [x] | **E2E skenario demo** PRD §12 (Playwright atau skrip manual terdokumentasi) | P1 | M | M11-01 | Skenario lulus dari DB kosong + seed |
| M11-06 | [x] | **Review keamanan**: grep `service_role` di bundle klien, tinjau semua policy RLS & storage, uji upload tipe terlarang | P0 | S | M1-05 | Tidak ada kebocoran key; tes RLS hijau |
| M11-07 | [x] | README final: setup Supabase, akun demo, diagram alur status, daftar asumsi | P1 | S | M11-05 | Orang lain bisa menjalankan dari nol |
| M11-08 | [ ] | Pass performa (indeks, `select` seperlunya, gambar) | P2 | S | M11-05 | LCP < 2.5 dtk lokal |

## M12 — Nice-to-have `P3`
| ID | Status | Task | Pri | Size | Dep |
|---|---|---|---|---|---|
| M12-01 | [ ] | Voucher / diskon (kolom `discount` sudah tersedia) | P3 | M | M4 |
| M12-02 | [ ] | Ulasan & rating produk setelah `DELIVERED` | P3 | M | M6 |
| M12-03 | [ ] | Wishlist | P3 | S | M3 |
| M12-04 | [ ] | Mode gelap | P3 | M | M10 |
| M12-05 | [ ] | Live-map simulasi posisi kurir | P3 | L | M6 |
| M12-06 | [ ] | Jadwal `pg_cron` untuk `cancel_expired_orders` & ringkasan harian | P3 | S | M2-06 |

---

## Ringkasan hitung
| Prioritas | Fokus |
|---|---|
| **P0** | Fondasi, auth+RLS, RPC order/stok, katalog, checkout, operasional pegawai, kurir+realtime, opname inti, dashboard & ekspor, seed, review keamanan |
| **P1** | Tes (RLS/domain/opname/ekspor), foto produk, notifikasi, kontrol admin, hero landing, hardening |
| **P2** | PDF print, lembar hitung opname, shell dashboard konsisten, perf pass |
| **P3** | Voucher, ulasan, wishlist, dark mode, live-map, pg_cron, kolom ekstra |

## Definition of Done milestone
Sebuah milestone dianggap **selesai** bila: semua task **P0 & P1**-nya `[x]`, `npm run build` + `npm test` hijau, tidak ada error konsol pada halaman terkait, dan fitur dapat didemokan manual sesuai alur terkait di `PRD.md` §12.
