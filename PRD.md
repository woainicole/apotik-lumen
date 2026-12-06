# PRD — Apotik E-Commerce (4 Peran: Customer, Kurir, Pegawai, Admin)

> Dokumen ini ditulis untuk **AI coding agent**. Baca seluruhnya sebelum menulis kode. Kerjakan task di **`TASKS.md`** (M0 → M12, dengan prioritas P0–P3); §14 hanya ringkasannya. Jika ada konflik antar bagian, urutan prioritas: **§6 Business Rules > §5 Arsitektur & Data (Supabase) > §7 Fitur > §10 Design**.

---

## 1. Ringkasan

**Nama produk (placeholder, mudah diganti lewat `lib/brand.ts`):** `APOTIK LUMEN` — *"Obat tepat, sampai tepat waktu."*

Website e-commerce apotik untuk **demo tugas kuliah**. Customer bisa browse produk, memasukkan ke keranjang, checkout, dan melacak pengiriman. Kurir memperbarui progres pengiriman yang langsung terlihat customer. Pegawai mengurus operasional belakang layar (verifikasi pesanan & resep, stok, packing). Admin memegang kendali penuh.

**Tujuan utama:** demo end-to-end yang meyakinkan (satu pesanan mengalir lewat keempat peran) dengan kode yang rapi dan mudah dijelaskan saat presentasi.

**Non-goals:** payment gateway sungguhan, integrasi ekspedisi pihak ketiga, integrasi BPOM/SIA, peta real-time berbayar, aplikasi native, multi-cabang.

---

## 2. Scope

### In scope (MVP — wajib)
- **Supabase** sebagai backend: Auth, Postgres, Storage, Realtime; **Row Level Security** di semua tabel
- Auth + RBAC 4 peran
- Katalog produk (cari, filter, sort, detail, **produk terpopuler**)
- Keranjang, checkout, pembayaran **simulasi**
- Upload & verifikasi **resep dokter** untuk obat keras
- Tracking pesanan dengan timeline **realtime** (customer melihat update kurir)
- Dashboard kurir (terima tugas, update status, bukti pengiriman)
- **Dashboard pegawai** (KPI operasional, antrean, produk terpopuler, low stock, near expiry)
- **Stock opname** oleh pegawai (sesi hitung fisik, selisih, approval admin bila selisih besar)
- **Upload foto produk** (Supabase Storage, multi-foto, foto utama)
- Dashboard admin (KPI, user, master data, pengaturan, audit log)
- **Laporan + ekspor** CSV & XLSX (PDF via print)
- Notifikasi in-app
- Seed data + akun demo

### Nice-to-have (kerjakan hanya setelah MVP selesai & lolos checklist §13)
- Voucher/diskon, ulasan produk, wishlist, ekspor CSV laporan, mode gelap, live-map simulasi kurir

---

## 3. Peningkatan dari Brief Awal

Brief awal hanya menyebut browse → keranjang → checkout, update kurir, pegawai "behind the scene", admin kontrol. Supaya terasa seperti apotik sungguhan (dan nilai tugas lebih tinggi), ditambahkan:

| # | Peningkatan | Alasan |
|---|---|---|
| 1 | **Klasifikasi obat** (Bebas / Bebas Terbatas / Keras-Resep / Non-obat) | Ciri khas apotik; membedakan dari e-commerce biasa |
| 2 | **Upload resep + verifikasi apoteker** untuk obat keras | Alur bisnis paling relevan, mudah didemokan |
| 3 | **Stok per batch + tanggal kedaluwarsa (FEFO)** | Realistis; stok kedaluwarsa tidak boleh terjual |
| 4 | **Status pesanan berbentuk state machine** dengan transisi terkontrol per peran | Mencegah data kacau; mudah diuji |
| 5 | **Pembayaran simulasi** (tombol "Bayar (Demo)", COD, transfer manual + upload bukti) | Tanpa gateway tapi tetap terlihat alur bayar |
| 6 | **Bukti pengiriman** (foto/catatan + nama penerima) oleh kurir | Meyakinkan & berguna saat dispute |
| 7 | **Notifikasi in-app** tiap perubahan status | Customer & staf selalu tahu |
| 8 | **Audit log** semua aksi sensitif | Admin "pegang kendali" benar-benar bisa dibuktikan |
| 9 | **Low-stock & near-expiry alert** di dashboard pegawai/admin | Operasional apotik nyata |
| 10 | **Ongkir berdasarkan zona** (tabel sederhana, tanpa API) | Hitung ongkir tanpa layanan eksternal |
| 11 | **Pembatalan & pengiriman gagal** punya alur jelas (stok dikembalikan) | Edge case yang sering terlewat |
| 12 | **Laporan** (penjualan harian, produk terlaris, performa kurir) | Nilai tambah untuk admin |
| 13 | **Supabase + RLS** (default-deny) & logika atomik di Postgres function | Keamanan data ditegakkan di database, bukan hanya UI |
| 14 | **Stock opname** bersiklus (draft → submit → approval bila selisih besar → apply) + ledger mutasi stok | Stok bisa dipertanggungjawabkan |
| 15 | **Produk terpopuler** (jendela waktu 7/30/90 hari) | Dipakai di landing, katalog, dashboard |
| 16 | **Ekspor laporan** CSV & XLSX + tercatat di audit log | Kebutuhan admin/pegawai nyata |
| 17 | **Upload foto produk** multi-foto dengan kompresi di sisi klien | Katalog terlihat profesional |

> Disclaimer wajib di UI: *"Aplikasi ini hanya untuk keperluan demo akademik. Bukan apotik sungguhan."* Tampilkan di footer & halaman checkout.

---

## 4. Peran & Hak Akses (RBAC)

| Peran | Tujuan | Boleh | Tidak boleh |
|---|---|---|---|
| **CUSTOMER** | Belanja & melacak | Browse, keranjang, checkout, upload resep, bayar (demo), lihat tracking, batalkan pesanan sebelum `PACKED`, riwayat, kelola alamat/profil, beri ulasan | Akses halaman staf/kurir/admin |
| **PEGAWAI** (staff) | Operasional | Lihat semua pesanan, konfirmasi pembayaran manual, **setujui/tolak resep**, proses & packing, **assign kurir**, kelola stok & batch, **stock opname**, CRUD produk + **upload foto produk** (kecuali hapus permanen), **dashboard operasional & ekspor laporan operasional** | Kelola user, ubah pengaturan sistem, lihat laporan keuangan/penjualan penuh, menyetujui opname bernilai besar, hapus data |
| **KURIR** | Pengiriman | Lihat tugas yang di-assign ke dirinya, ambil paket (`PICKED_UP`), mulai antar, update status, upload bukti, tandai gagal + alasan | Melihat pesanan kurir lain, mengubah isi pesanan/harga |
| **ADMIN** | Kendali penuh | Semua akses pegawai + CRUD user & peran, master data (kategori, zona ongkir, voucher), override status pesanan (dengan alasan), laporan, pengaturan, audit log, hapus/nonaktifkan | — |

**Aturan penegakan:** RBAC dicek di **empat lapis**: (1) middleware route, (2) guard (`requireRole`) di setiap server action / route handler, (3) **Row Level Security** Postgres (lapis yang tidak bisa dilewati meski klien dimodifikasi), (4) pengecekan peran di dalam setiap Postgres function (RPC). Jangan hanya menyembunyikan tombol di UI.

---

## 5. Arsitektur, Supabase & Data Model

### 5.1 Stack (default — jangan ganti tanpa alasan kuat)
- **Next.js 14+ (App Router) + TypeScript (strict)** + **Tailwind CSS** (token dari §10)
- **Supabase** (hosted free tier atau lokal via Supabase CLI):
  - **Postgres** — satu-satunya sumber data; tanpa ORM. Akses via `@supabase/supabase-js` + `@supabase/ssr`.
  - **Auth** — email + password. Tanpa OAuth.
  - **Storage** — foto produk, resep, bukti bayar, bukti kirim.
  - **Realtime** — `postgres_changes` untuk tracking & notifikasi.
- **Migrasi:** SQL di `supabase/migrations/*.sql` (dijalankan `supabase db push` / `supabase db reset`). **Types:** `supabase gen types typescript` → `lib/database.types.ts`.
- **Logika bisnis atomik = Postgres function (RPC)**, bukan rangkaian query dari klien (lihat §5.6).
- **Validasi:** `zod` di semua server action / route handler.
- **Ekspor:** CSV (tulis manual, UTF-8 BOM) + **XLSX via `exceljs`** (server-side).
- **Chart:** `recharts` atau SVG buatan sendiri bergaya tile.
- **Testing:** Vitest (util TS) + skrip tes SQL/RPC terhadap Supabase lokal (login sebagai tiap peran); Playwright opsional untuk 1 skenario E2E.
- **Font:** `next/font/google` → Archivo (variable, width axis) & Inter.
- **Env (`.env.example`):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (**server-only, tidak boleh pernah sampai ke bundle klien**).

> Jika kampus mewajibkan stack lain, pertahankan domain model, state machine, dan UX; terjemahkan implementasinya.

### 5.2 Struktur folder
```
/app
  /(public)       page.tsx (landing), produk/, produk/[slug]/, keranjang/, login/, register/
  /(customer)     checkout/, pesanan/, pesanan/[id]/, profil/, alamat/, notifikasi/
  /kurir          page.tsx, tugas/[id]/
  /pegawai        page.tsx (dashboard), pesanan/, resep/, stok/, produk/, opname/, laporan/
  /admin          page.tsx (dashboard), pengguna/, master/, opname/, laporan/, pengaturan/, audit/
  /api            reports/[type]/export/route.ts, health/route.ts
/components       ui/, layout/, domain/, charts/
/lib              supabase/{client,server,admin}.ts, rbac.ts, brand.ts, money.ts, export.ts, database.types.ts
/supabase         migrations/, seed/, config.toml
/scripts          seed.ts
/tests            rls.test.ts, order-machine.test.ts, stock.test.ts, opname.test.ts, export.test.ts
/public           images/ (placeholder), grain.svg
```

### 5.3 Prinsip akses data (aturan emas)
1. **RLS aktif di semua tabel** (default-deny). Tabel tanpa policy = tidak bisa diakses.
2. Browser/klien hanya boleh: `SELECT` sesuai RLS, serta mutasi sederhana milik sendiri (`cart_items`, `addresses`, nama/telepon di `profiles`, `notifications.read_at`).
3. **Semua mutasi domain** (order, stok, opname, status, role) lewat **RPC `security definer`** dengan `set search_path = public`, yang selalu: cek `auth.uid()` + peran → validasi → ubah data → tulis `order_events`/`stock_movements`/`notifications`/`audit_logs` **dalam satu transaksi**.
4. `role` pada `profiles` **tidak boleh diubah klien** (tidak ada policy UPDATE untuk kolom itu; perubahan hanya lewat RPC admin). Jangan percaya `user_metadata` untuk peran.
5. `service_role` hanya di server: membuat akun staf (`auth.admin.createUser`), seed, dan ekspor besar. Selalu cek peran dulu di server sebelum memakainya.

### 5.4 Skema Postgres (acuan; boleh disempurnakan, jangan hilangkan tabel/kolom inti)
```sql
create type user_role      as enum ('CUSTOMER','PEGAWAI','KURIR','ADMIN');
create type drug_class     as enum ('BEBAS','BEBAS_TERBATAS','KERAS','NON_OBAT');
create type payment_method as enum ('SIMULATED','COD','TRANSFER');
create type payment_status as enum ('UNPAID','PENDING_CONFIRMATION','PAID','REFUNDED');
create type rx_status      as enum ('NOT_REQUIRED','PENDING','APPROVED','REJECTED');
create type order_status   as enum ('PENDING_PAYMENT','AWAITING_REVIEW','PROCESSING','PACKED',
  'ASSIGNED','PICKED_UP','ON_DELIVERY','DELIVERED','DELIVERY_FAILED','CANCELLED');
create type movement_type  as enum ('INBOUND','SALE','CANCEL_RETURN','OPNAME_ADJUST','MANUAL_ADJUST','EXPIRED_WRITEOFF');
create type opname_status  as enum ('DRAFT','PENDING_APPROVAL','APPLIED','REJECTED');

create table profiles (            -- 1:1 dengan auth.users; dibuat oleh trigger saat signup (role selalu CUSTOMER)
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null, phone text,
  role user_role not null default 'CUSTOMER',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  label text not null, recipient text not null, phone text not null,
  street text not null, district text not null, city text not null, postal_code text not null,
  notes text, is_default boolean not null default false
);
create table categories (id uuid primary key default gen_random_uuid(), name text unique not null, slug text unique not null);

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null, name text not null, slug text unique not null,
  description text not null, composition text, dosage text, warning text, manufacturer text,
  drug_class drug_class not null, requires_rx boolean not null default false,
  price integer not null check (price >= 0),          -- rupiah, INTEGER (bukan float)
  cost_price integer check (cost_price >= 0),         -- untuk nilai stok; fallback ke price
  unit text not null, reorder_level integer not null default 10,
  is_active boolean not null default true,
  category_id uuid not null references categories(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint rx_matches_class check (requires_rx = (drug_class = 'KERAS'))
);
create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  storage_path text not null,                         -- path di bucket product-images
  sort_order int not null default 0, is_primary boolean not null default false
);
create unique index one_primary_image on product_images(product_id) where is_primary;

create table stock_batches (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  batch_no text not null, quantity int not null check (quantity >= 0),
  expiry_date date not null, received_at timestamptz not null default now(),
  unique (product_id, batch_no)
);
create index on stock_batches (product_id, expiry_date);
create table stock_movements (                         -- LEDGER: setiap perubahan stok wajib punya baris
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  batch_id uuid references stock_batches(id),
  type movement_type not null, qty_change int not null,
  ref_type text, ref_id uuid, note text,
  actor_id uuid references profiles(id), created_at timestamptz not null default now()
);

create table cart_items (
  user_id uuid references profiles(id) on delete cascade,
  product_id uuid references products(id),
  qty int not null check (qty > 0), primary key (user_id, product_id)
);
create table orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,                            -- "LMN-20261204-0001"
  customer_id uuid not null references profiles(id),
  courier_id uuid references profiles(id),
  address_snapshot jsonb not null,
  subtotal int not null, shipping_fee int not null, discount int not null default 0, total int not null,
  status order_status not null default 'PENDING_PAYMENT',
  payment_method payment_method not null, payment_status payment_status not null default 'UNPAID',
  payment_proof_path text,
  rx_status rx_status not null default 'NOT_REQUIRED', rx_file_path text, rx_reject_reason text,
  cancel_reason text, fail_reason text, proof_photo_path text, received_by text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on orders (customer_id, created_at desc);
create index on orders (courier_id, status);
create index on orders (status, created_at);
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  name_snapshot text not null, price_snapshot int not null, qty int not null check (qty > 0),
  allocations jsonb not null                            -- [{"batch_id":"...","qty":2}] hasil FEFO
);
create table order_events (                              -- sumber timeline tracking (Realtime)
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  status order_status not null, note text,
  actor_id uuid references profiles(id), actor_role user_role,
  created_at timestamptz not null default now()
);

create table opname_sessions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,                            -- "OPN-20261204-001"
  status opname_status not null default 'DRAFT',
  scope jsonb not null,                                 -- {"type":"ALL"|"CATEGORY"|"PRODUCTS","ids":[...]}
  note text, created_by uuid not null references profiles(id),
  created_at timestamptz not null default now(), submitted_at timestamptz,
  total_abs_diff_value int,                             -- Σ |selisih| × harga (untuk threshold approval)
  approved_by uuid references profiles(id), approved_at timestamptz, reject_reason text
);
create table opname_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references opname_sessions(id) on delete cascade,
  product_id uuid not null references products(id),
  batch_id uuid not null references stock_batches(id),
  system_qty_snapshot int not null,                     -- saat sesi dibuat
  system_qty_at_submit int,                             -- saat submit
  physical_qty int,                                     -- input pegawai
  reason text, note text,                               -- alasan wajib bila selisih ≠ 0
  drifted boolean not null default false,               -- stok berubah sejak snapshot
  unique (session_id, batch_id)
);

create table shipping_zones (id uuid primary key default gen_random_uuid(), district text unique not null, fee int not null, eta_minutes int not null);
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles(id) on delete cascade, title text not null, body text not null, link text, read_at timestamptz, created_at timestamptz not null default now());
create table audit_logs (id uuid primary key default gen_random_uuid(), actor_id uuid, actor_role user_role, action text not null, entity text not null, entity_id uuid, meta jsonb, created_at timestamptz not null default now());
create table settings (key text primary key, value text not null);
```

**Default `settings`:** `free_shipping_min=150000`, `default_shipping_fee=15000`, `safe_expiry_days=30`, `near_expiry_days=60`, `max_qty_keras=3`, `opname_approval_threshold=500000`, `popular_window_days=30`, `store_name`, `store_address`, `store_phone`, `dummy_bank_account`.

**Trigger wajib:** `handle_new_user` (insert `profiles` role `CUSTOMER`), `set_updated_at` (products, orders), larangan `UPDATE` langsung pada `orders.status`/`stock_batches.quantity` dari role `authenticated` (hanya function `security definer` yang boleh).

### 5.5 Storage buckets
| Bucket | Akses baca | Akses tulis | Isi | Aturan |
|---|---|---|---|---|
| `product-images` | **Publik** | PEGAWAI, ADMIN | foto produk `{product_id}/{uuid}.webp` | jpg/png/webp, ≤ 2 MB, maks 5 foto/produk |
| `prescriptions` | Privat: pemilik order + PEGAWAI/ADMIN (signed URL 60 dtk) | CUSTOMER (folder `{user_id}/`) | resep | jpg/png/webp/pdf, ≤ 3 MB |
| `payment-proofs` | Privat: pemilik + PEGAWAI/ADMIN | CUSTOMER | bukti transfer | idem |
| `delivery-proofs` | Privat: pemilik order + PEGAWAI/ADMIN + kurir ybs | KURIR (order miliknya) | foto bukti kirim | idem |

Policy storage memakai `public.current_role()`; nama file selalu di-random (uuid), jangan memakai nama asli file.

### 5.6 RLS (ringkasan policy) & RPC
**Helper:** `public.current_role()` → `stable security definer`, mengembalikan role dari `profiles` untuk `auth.uid()` (NULL bila `is_active=false`).

| Tabel | SELECT | Mutasi langsung |
|---|---|---|
| `profiles` | diri sendiri; PEGAWAI/ADMIN semua (kolom non-sensitif); KURIR: profil customer dari order miliknya | diri sendiri (`full_name`,`phone` saja) |
| `addresses`, `cart_items` | pemilik | pemilik |
| `categories`, `products`, `product_images`, `shipping_zones` | semua (produk aktif); staf semua | PEGAWAI/ADMIN (kategori & zona: ADMIN) |
| `stock_batches`, `stock_movements` | PEGAWAI/ADMIN (customer hanya total via view `v_product_stock`) | **tidak ada** (RPC) |
| `orders`, `order_items`, `order_events` | CUSTOMER: miliknya; KURIR: `courier_id = auth.uid()`; PEGAWAI/ADMIN: semua | **tidak ada** (RPC) |
| `notifications` | pemilik | pemilik (`read_at`) |
| `opname_*` | PEGAWAI/ADMIN | **tidak ada** (RPC) |
| `audit_logs`, `settings` | ADMIN (settings: baca publik untuk kunci non-sensitif via view) | ADMIN (audit: hanya RPC) |

**RPC wajib (semua `security definer`, cek peran di baris pertama):**
| RPC | Peran | Tugas |
|---|---|---|
| `create_order(address_id, payment_method, rx_path)` | CUSTOMER | validasi keranjang/stok/resep/max-qty keras → FEFO → hitung harga & ongkir → snapshot → kode order → event + movement `SALE` |
| `pay_simulated(order_id, success)` / `confirm_transfer(order_id)` | CUSTOMER / PEGAWAI,ADMIN | ubah `payment_status`, transisi ke `AWAITING_REVIEW` |
| `review_prescription(order_id, approve, reason)` | PEGAWAI,ADMIN | set `rx_status` |
| `assign_courier(order_id, courier_id)` | PEGAWAI,ADMIN | `PACKED → ASSIGNED` |
| `transition_order(order_id, to_status, payload jsonb)` | sesuai §6.1 | satu-satunya pintu perubahan status; efek stok, event, notif, audit |
| `receive_batch(...)`, `adjust_stock(...)` | PEGAWAI,ADMIN | movement `INBOUND` / `MANUAL_ADJUST` |
| `create_opname(scope, note)`, `save_opname_items(session_id, items)`, `submit_opname(session_id)`, `approve_opname(id)`, `reject_opname(id, reason)` | PEGAWAI (admin untuk approve/reject) | lihat §7.6 |
| `popular_products(days, lim)` | publik (tanpa data finansial untuk anon) | lihat §7.5 |
| `report_sales/orders/top_products/stock/expiry/opname/courier/movements(from, to)` | sesuai §7.5 | data laporan |
| `admin_set_role(user_id, role)`, `admin_set_active(user_id, bool)` | ADMIN | + audit |
| `cancel_expired_orders()` | sistem (`pg_cron` bila tersedia, atau dipanggil lazy saat dashboard dibuka) | batalkan `PENDING_PAYMENT` > 24 jam |

### 5.7 Realtime
Aktifkan publication Realtime untuk `orders`, `order_events`, `notifications`. Klien subscribe dengan filter (`order_id=eq.<id>`, `user_id=eq.<id>`); **RLS tetap berlaku** pada event Realtime. Jika koneksi gagal → fallback *polling* 15 detik. Pegawai/kurir juga subscribe agar antrean/tugas baru muncul tanpa refresh.

---

## 6. Business Rules (WAJIB — jadikan unit test)

### 6.1 State machine pesanan
Satu-satunya cara mengubah status adalah RPC Postgres `transition_order(order_id, to_status, payload)` (plus RPC khusus di §5.6 yang memanggilnya). Function ini: memvalidasi transisi + peran, menulis `order_events`, mengirim `notifications`, menulis `audit_logs`, dan menjalankan efek samping stok — **dalam satu transaksi**. Tabel `orders` tidak boleh di-UPDATE langsung dari klien.

| Dari | Ke | Siapa | Syarat / efek |
|---|---|---|---|
| — | `PENDING_PAYMENT` | Customer (checkout) | Stok dialokasikan (FEFO) & **dikurangi** saat order dibuat |
| `PENDING_PAYMENT` | `AWAITING_REVIEW` | Customer (bayar demo) / sistem (COD) / Pegawai (konfirmasi transfer) | `paymentStatus` → `PAID` (atau tetap `UNPAID` bila COD) |
| `PENDING_PAYMENT` | `CANCELLED` | Customer, Pegawai, Admin, atau sistem (timeout 24 jam) | Stok dikembalikan ke batch asal |
| `AWAITING_REVIEW` | `PROCESSING` | Pegawai/Admin | Bila `requiresRx` → `rxStatus` harus `APPROVED` |
| `AWAITING_REVIEW` | `CANCELLED` | Pegawai/Admin (mis. resep ditolak), Customer | Stok kembali; bila sudah PAID → `REFUNDED` (simulasi) |
| `PROCESSING` | `PACKED` | Pegawai/Admin | — |
| `PACKED` | `ASSIGNED` | Pegawai/Admin | `courierId` wajib diisi (kurir aktif) |
| `ASSIGNED` | `PICKED_UP` | Kurir ybs | — |
| `PICKED_UP` | `ON_DELIVERY` | Kurir ybs | — |
| `ON_DELIVERY` | `DELIVERED` | Kurir ybs | Wajib `receivedBy`; foto bukti opsional; COD → `paymentStatus=PAID` |
| `ON_DELIVERY` | `DELIVERY_FAILED` | Kurir ybs | Wajib `failReason` |
| `DELIVERY_FAILED` | `ASSIGNED` | Pegawai/Admin | Coba kirim ulang (boleh ganti kurir) |
| `DELIVERY_FAILED` | `CANCELLED` | Pegawai/Admin | Stok kembali |
| *apa pun* | *apa pun* | **Admin only** (override) | Wajib alasan; tercatat di AuditLog |

Customer **tidak bisa** membatalkan setelah `PACKED`.

### 6.2 Resep
- Jika keranjang berisi ≥1 produk `requiresRx` → checkout **wajib** upload foto/PDF resep; `rxStatus=PENDING`.
- Pesanan tidak boleh ke `PROCESSING` sebelum pegawai menyetujui resep.
- Resep ditolak → wajib `rxRejectReason`; customer diberi pilihan **upload ulang** (status kembali `PENDING`) atau batalkan.
- Obat `KERAS` tidak boleh dibeli lebih dari **qty maksimum per order** (setting, default 3) — contoh aturan sederhana.

### 6.3 Stok (FEFO — First Expired, First Out)
- Stok tersedia produk = jumlah `quantity` batch dengan `expiryDate > now + 30 hari` (batas aman, bisa di-setting).
- Alokasi: urutkan batch by `expiryDate` ASC, ambil sampai qty terpenuhi; simpan di `OrderItem.allocations`.
- Order dibuat dalam transaksi; jika stok kurang saat checkout → tolak dengan pesan jelas per item.
- Batch kedaluwarsa tidak dihitung & ditandai di dashboard. Stok tidak boleh negatif.
- Pembatalan → kembalikan sesuai `allocations`.
- **Setiap** perubahan `stock_batches.quantity` wajib disertai baris `stock_movements` (ledger) dalam transaksi yang sama: penjualan `SALE`, pembatalan `CANCEL_RETURN`, barang masuk `INBOUND`, opname `OPNAME_ADJUST`, kedaluwarsa `EXPIRED_WRITEOFF`, koreksi manual `MANUAL_ADJUST`. Invarian: `Σ qty_change` per batch = `quantity` batch.
- **Low stock:** total < `reorderLevel`. **Near expiry:** ≤ 60 hari.

### 6.4 Harga & ongkir
- Semua uang = **integer rupiah**. Format via `formatRupiah()` di `lib/money.ts`.
- `subtotal = Σ priceSnapshot × qty`; `shippingFee` dari `ShippingZone` berdasarkan `district` alamat (default fee bila tidak ada); gratis ongkir bila `subtotal ≥ freeShippingMin` (Setting).
- `total = subtotal + shippingFee − discount`.
- Harga disalin ke `OrderItem` saat checkout (perubahan harga setelahnya tidak memengaruhi order lama).

### 6.5 Pembayaran (simulasi)
Tiga metode di checkout:
1. **Bayar Demo** — halaman "pembayaran" tiruan dengan tombol *Simulasikan Pembayaran Berhasil* / *Gagal*.
2. **Transfer Manual** — tampilkan rekening dummy; customer upload bukti → `PENDING_CONFIRMATION`; pegawai konfirmasi.
3. **COD** — dibayar saat `DELIVERED`.

### 6.6 Keamanan minimum
- Auth lewat **Supabase Auth**; password min 8 karakter (diatur di Supabase), aktifkan proteksi rate-limit bawaan.
- Register publik **hanya** membuat `CUSTOMER`. Akun pegawai/kurir/admin dibuat oleh Admin (server action memakai `service_role` setelah cek peran).
- RLS & RPC sesuai §5.3–5.6; `SUPABASE_SERVICE_ROLE_KEY` tidak boleh di-import dari file yang dipakai komponen klien.
- Semua input dari klien divalidasi `zod` sebelum memanggil RPC; RPC memvalidasi ulang (jangan percaya klien).
- Upload: validasi MIME + ukuran di klien **dan** server, nama file di-random, bucket privat memakai signed URL berumur pendek.
- Akun `is_active=false`: `current_role()` bernilai NULL → semua akses ditolak, middleware melakukan sign-out.
- Disclaimer demo tampil di footer & checkout.

---

## 7. Fitur per Modul & Acceptance Criteria

### 7.1 Public & Customer
- **Landing:** hero bergaya editorial (lihat §10.5), kategori, produk unggulan, cara kerja, footer disclaimer.
- **Katalog `/produk`:** pencarian (nama/komposisi), filter kategori & golongan obat, sort (**terpopuler**, harga, nama, terbaru), pagination 12/halaman. Badge **"Terpopuler"** untuk 8 produk teratas. Badge **"Perlu Resep"** pada obat keras. Label **Stok Habis** bila 0.
- **Detail `/produk/[slug]`:** deskripsi, komposisi, aturan pakai, peringatan, stok, tombol tambah keranjang (qty stepper), produk terkait.
- **Keranjang:** ubah qty, hapus, ringkasan; tersimpan di DB untuk user login (guest cart di localStorage di-merge saat login).
- **Checkout:** pilih/tambah alamat → lihat ongkir → upload resep (jika perlu) → pilih metode bayar → konfirmasi → halaman sukses.
- **Pesanan `/pesanan`:** daftar + filter status. **Detail `/pesanan/[id]`:** timeline `OrderEvent`, info kurir (nama, telepon, tombol `tel:`), rincian, aksi batal (bila diizinkan), upload ulang resep, upload bukti transfer.
- **Tracking live:** halaman detail subscribe **Supabase Realtime** (`order_events`, `orders`); saat status berubah timeline bertambah otomatis + toast + notifikasi. Fallback polling 15 detik bila koneksi Realtime gagal.
- **Notifikasi:** ikon lonceng di header dengan badge belum-dibaca + halaman daftar.

**Acceptance:** customer A tidak bisa membuka pesanan customer B (404/403). Checkout dengan obat keras tanpa resep **gagal**. Qty melebihi stok **gagal** dengan pesan per item.

### 7.2 Kurir
- **Dashboard:** tab *Tugas Baru* (`ASSIGNED`), *Sedang Diantar* (`PICKED_UP`/`ON_DELIVERY`), *Riwayat*. Ringkasan hari ini (selesai, gagal).
- **Detail tugas:** alamat + catatan + tombol buka Google Maps (`https://www.google.com/maps/search/?api=1&query=...`), telepon penerima, daftar item (tanpa harga detail kecuali COD → tampilkan total tagih).
- **Aksi besar & mobile-first:** *Ambil Paket → Mulai Antar → Selesai / Gagal*. Selesai wajib nama penerima + foto opsional. Gagal wajib alasan (dropdown + catatan).
- Setiap aksi langsung muncul di timeline customer.

**Acceptance:** kurir hanya melihat tugas miliknya; tidak bisa lompat status.

### 7.3 Pegawai
- **Dashboard** → lihat §7.5.
- **Antrean pesanan:** tabel filter status, aksi cepat per baris, update otomatis via Realtime.
- **Verifikasi resep:** viewer gambar/PDF (signed URL) + Setujui / Tolak (alasan wajib).
- **Konfirmasi transfer:** lihat bukti → konfirmasi.
- **Packing & assign:** tandai `PACKED`, pilih kurir (dropdown kurir aktif + jumlah tugas aktif), cetak *packing slip* (halaman print-friendly).
- **Stok & batch:** daftar produk + total stok + batch + status (aman / low stock / near expiry / kedaluwarsa); **barang masuk** (`receive_batch`); koreksi manual (alasan wajib); tampilan **ledger mutasi stok** per produk.
- **Stock opname** → lihat §7.6.
- **Produk:** tambah/edit/nonaktifkan + **upload foto** → lihat §7.7.
- **Laporan operasional + ekspor** → lihat §7.5.

### 7.4 Admin
- Semua kemampuan pegawai +:
- **Dashboard admin** & **laporan penuh + ekspor** → §7.5.
- **Pengguna:** CRUD, ubah peran, aktif/nonaktif, reset password.
- **Master data:** kategori, zona ongkir, pengaturan (§5.4 `settings`).
- **Approval:** opname bernilai besar (§7.6), konfirmasi transfer.
- **Override pesanan:** ubah status paksa dengan alasan.
- **Audit log:** tabel terfilter (aktor, aksi, entitas, tanggal), termasuk catatan setiap ekspor laporan.

### 7.5 Dashboard, Produk Terpopuler & Laporan (+ Ekspor)

**Definisi "produk terpopuler":** `popular_products(days, lim)` = produk dengan **total `qty` terjual terbanyak** dalam `days` terakhir (default `settings.popular_window_days`=30) dari pesanan yang statusnya **bukan** `CANCELLED`/`PENDING_PAYMENT`; tie-break: omzet lalu nama. Mengembalikan `product_id, name, qty_sold, revenue, order_count`. Dipakai di: section landing "Terpopuler", sort katalog, badge, dashboard pegawai & admin. Untuk pengguna anonim/customer hanya `product_id`, `name`, `qty_sold` (tanpa omzet).

**Dashboard Pegawai (`/pegawai`)**
- Kartu KPI (klik → daftar terfilter): menunggu verifikasi, resep pending, transfer menunggu konfirmasi, siap packing, siap di-assign, sedang dikirim, **low stock**, **near expiry**, opname draft/menunggu approval.
- Grafik pesanan masuk 7 hari terakhir.
- **Top 5 produk terpopuler** (toggle 7/30/90 hari).
- Tabel *Low stock* dan *Near expiry* dengan aksi cepat ("Barang masuk", "Mulai opname produk ini").
- Daftar 5 aktivitas stok terakhir (ledger).

**Dashboard Admin (`/admin`)**
- KPI: omzet hari ini & bulan ini, jumlah pesanan, rata-rata nilai pesanan (AOV), persentase batal, pelanggan baru, nilai stok.
- Grafik omzet 30 hari (garis) + distribusi status pesanan (bar).
- **Top 10 produk terpopuler** (toggle 7/30/90 hari; urut by qty atau omzet).
- Performa kurir (selesai, gagal, rata-rata durasi `PICKED_UP → DELIVERED`).
- **Perlu tindakan:** opname menunggu approval, transfer menunggu konfirmasi, stok kritis.

**Laporan (`/admin/laporan`, subset di `/pegawai/laporan`)** — filter rentang tanggal (+ preset: hari ini, 7/30 hari, bulan ini), preview tabel berpaginasi, tombol **Ekspor**.

| ID | Laporan | Kolom utama | Admin | Pegawai |
|---|---|---|---|---|
| R1 | Penjualan (per hari/minggu/bulan) | periode, jml pesanan, item terjual, subtotal, ongkir, diskon, total | ✅ | ❌ |
| R2 | Daftar pesanan | kode, tanggal, customer, status, metode bayar, total, kurir | ✅ | ✅ (tanpa kolom keuangan) |
| R3 | Produk terpopuler/terlaris | peringkat, SKU, nama, kategori, qty, omzet, jml pesanan | ✅ | ✅ (tanpa omzet) |
| R4 | Stok saat ini | SKU, produk, total stok, reorder level, status, nilai stok | ✅ | ✅ (tanpa nilai) |
| R5 | Batch & kedaluwarsa | SKU, produk, batch, qty, tgl exp, sisa hari | ✅ | ✅ |
| R6 | Riwayat opname | kode sesi, tanggal, pegawai, produk, batch, sistem, fisik, selisih, alasan, status | ✅ | ✅ |
| R7 | Performa kurir | kurir, selesai, gagal, rata-rata durasi, total COD ditagih | ✅ | ❌ |
| R8 | Mutasi stok (ledger) | waktu, produk, batch, tipe, perubahan, referensi, aktor | ✅ | ✅ |

**Ekspor (wajib):**
- Endpoint `GET /api/reports/[type]/export?format=csv|xlsx&from=YYYY-MM-DD&to=YYYY-MM-DD` — cek sesi + peran + hak laporan **di server**; tolak 403 bila tidak berhak.
- **CSV:** UTF-8 **dengan BOM** (agar terbaca benar di Excel), pemisah koma, angka uang **mentah (integer)**, tanggal ISO `YYYY-MM-DD HH:mm`.
- **XLSX (`exceljs`):** sheet `Ringkasan` (judul, rentang, dibuat oleh, waktu cetak, total) + sheet `Data`; header tebal, *freeze* baris header, auto-width, kolom uang berformat `#,##0`, kolom tanggal bertipe tanggal.
- **PDF (P2):** halaman laporan punya print stylesheet; tombol "Cetak / Simpan PDF" memakai `window.print()`.
- Batas 50.000 baris per ekspor (pesan jelas bila melebihi → persempit rentang).
- Nama file: `lumen-{type}-{from}_{to}.{ext}`.
- Setiap ekspor menulis `audit_logs` (`action='REPORT_EXPORT'`, meta: tipe, rentang, format, jumlah baris).
- **Konsistensi:** total di file ekspor **harus sama** dengan total di preview (tes otomatis).

### 7.6 Stock Opname (Pegawai)
**Tujuan:** mencocokkan stok sistem dengan stok fisik per batch, dengan jejak audit lengkap.

**Alur:**
1. **Mulai opname** (`/pegawai/opname` → "Mulai Opname"): pilih cakupan (**Semua** / **Kategori** / **Produk tertentu**) + catatan. `create_opname` membuat sesi `DRAFT` dan **snapshot** `system_qty_snapshot` untuk setiap batch dalam cakupan. Satu batch hanya boleh ada di satu sesi `DRAFT`/`PENDING_APPROVAL` pada satu waktu.
2. **Input hitung fisik:** tabel per produk → batch (no. batch, tgl exp, qty sistem, **qty fisik** [input], selisih otomatis berwarna, **alasan**). Alasan (dropdown: *rusak, hilang, salah hitung, kedaluwarsa, lainnya*) + catatan **wajib** bila selisih ≠ 0. Simpan sebagai draft kapan saja (`save_opname_items`), bisa dilanjutkan.
3. **Submit** (`submit_opname`): semua item dalam cakupan harus terisi. Sistem mengisi `system_qty_at_submit`; item yang berubah sejak snapshot (karena ada penjualan/pembatalan) ditandai `drifted` dan **wajib dikonfirmasi ulang** oleh pegawai. Selisih dihitung terhadap stok **saat submit**. Hitung `total_abs_diff_value = Σ |selisih| × (cost_price ?? price)`.
4. **Keputusan:**
   - `total_abs_diff_value ≤ settings.opname_approval_threshold` → langsung **`APPLIED`**.
   - Lebih besar → **`PENDING_APPROVAL`**; Admin menerima notifikasi, lalu `approve_opname` (→ `APPLIED`) atau `reject_opname` dengan alasan (→ `REJECTED`, stok tidak berubah, pegawai boleh memperbaiki dengan sesi baru).
5. **Apply (atomik):** untuk setiap selisih ≠ 0 → update `stock_batches.quantity`, tulis `stock_movements` (`OPNAME_ADJUST`; bila alasan *kedaluwarsa* → `EXPIRED_WRITEOFF`), tulis `audit_logs`. Sesi `APPLIED`/`REJECTED` **read-only**.
6. **Riwayat & ekspor:** daftar sesi + detail; ekspor hasil opname (R6). **Lembar hitung** (template CSV/XLSX tanpa kolom qty sistem untuk "hitung buta") — P2.

**Acceptance:** stok tidak bisa menjadi negatif; selisih tanpa alasan ditolak; apply gagal total jika satu item gagal (rollback); stok akhir batch = `physical_qty`; ledger invarian (§6.3) tetap benar; dua sesi tidak bisa menyentuh batch yang sama bersamaan.

### 7.7 Upload Foto Produk
- Di form produk (`/pegawai/produk/[id]`): **dropzone** (drag & drop + pilih file), maks **5 foto**, pratinjau, **pilih foto utama**, urutkan (drag atau tombol naik/turun), hapus, progress bar, state error per file.
- **Kompresi di klien** sebelum upload: sisi terpanjang ≤ **1200 px**, konversi **WebP** kualitas ~0.82 (canvas); tolak jika > 2 MB setelah kompresi atau tipe bukan jpg/png/webp.
- Upload ke bucket `product-images` path `{product_id}/{uuid}.webp`; simpan baris `product_images` (path, urutan, `is_primary`). Menghapus foto = hapus objek storage **dan** barisnya; bila foto utama dihapus, foto berikutnya otomatis menjadi utama.
- Tampil via `next/image` (konfigurasi `remotePatterns` ke domain Supabase), `alt` = nama produk, ukuran responsif (`sizes`).
- Produk tanpa foto → **placeholder tile SVG** berwarna (selaras palet §10).
- Hanya PEGAWAI/ADMIN yang bisa menulis (policy storage + cek peran di server).

**Acceptance:** customer/anon bisa melihat foto tetapi tidak bisa mengunggah/menghapus (diuji); file tidak valid ditolak dengan pesan jelas; foto utama selalu tepat satu per produk (atau nol bila tak ada foto).

---

## 8. Routes & API (ringkas)

| Area | Route halaman | Peran |
|---|---|---|
| Public | `/`, `/produk`, `/produk/[slug]`, `/keranjang`, `/login`, `/register` | semua |
| Customer | `/checkout`, `/pesanan`, `/pesanan/[id]`, `/profil`, `/alamat`, `/notifikasi` | CUSTOMER |
| Kurir | `/kurir`, `/kurir/tugas/[id]` | KURIR |
| Pegawai | `/pegawai`, `/pegawai/pesanan`, `/pegawai/resep`, `/pegawai/stok`, `/pegawai/produk`, `/pegawai/produk/[id]`, `/pegawai/opname`, `/pegawai/opname/[id]`, `/pegawai/laporan` | PEGAWAI, ADMIN |
| Admin | `/admin`, `/admin/pengguna`, `/admin/master`, `/admin/opname`, `/admin/laporan`, `/admin/pengaturan`, `/admin/audit` | ADMIN |

Redirect pasca-login berdasarkan peran (`CUSTOMER→/`, `KURIR→/kurir`, `PEGAWAI→/pegawai`, `ADMIN→/admin`).

**Pola implementasi:** halaman = Server Component yang membaca lewat Supabase (RLS aktif); mutasi = **Server Action** yang validasi `zod` lalu memanggil **RPC** (§5.6). Route handler hanya untuk ekspor laporan & health-check. Error dikembalikan sebagai `{ error: { code, message, fields? } }`; pesan error RPC (`raise exception`) dipetakan ke pesan UI berbahasa Indonesia.

---

## 9. Seed Data & Akun Demo

`npm run seed` (idempoten) menjalankan `scripts/seed.ts` memakai `service_role`: membuat akun via `auth.admin.createUser` (UUID tetap), lalu mengisi data lain.
- **Akun** (password semua: `Demo1234!`):
  - `admin@lumen.test` (ADMIN)
  - `pegawai@lumen.test`, `pegawai2@lumen.test` (PEGAWAI)
  - `kurir@lumen.test`, `kurir2@lumen.test` (KURIR)
  - `customer@lumen.test` (CUSTOMER, 2 alamat)
- **Kategori:** Obat Demam & Nyeri, Batuk & Flu, Vitamin & Suplemen, Pencernaan, Kulit, Perawatan Ibu & Anak, Alat Kesehatan, Obat Resep.
- **±40 produk** realistis (nama generik umum: paracetamol, ibuprofen, OBH, antasida, vitamin C, dll.), sebagian KERAS (`requires_rx=true`), 1–3 batch/produk; **sengaja** ada beberapa batch hampir kedaluwarsa, 1 batch sudah kedaluwarsa, dan beberapa produk low-stock.
- **Foto produk:** placeholder lokal berwarna (SVG generator) diunggah ke bucket `product-images` oleh seed; **jangan hotlink** gambar pihak lain.
- **Zona ongkir:** 5–6 kecamatan dengan fee & ETA berbeda. **Settings** default §5.4.
- **±30 pesanan historis** (tersebar 30 hari, berbagai status) agar **produk terpopuler, grafik, dan laporan tidak kosong**; ±12 di antaranya masih aktif.
- **1–2 sesi opname contoh:** satu `APPLIED`, satu `PENDING_APPROVAL`.

---

## 10. Design System (diadaptasi dari referensi "ATRIUM MTL")

Referensi: situs editorial-museum bergaya **brutalist archive** — latar off-white hangat, headline raksasa uppercase, header putih melayang dengan sudut bawah membulat, dan mosaik tile berwarna/foto yang bergulir vertikal tanpa henti. **Adopsi bahasa visualnya, bukan kontennya.**

### 10.1 Yang diadopsi vs. diubah
| Aspek referensi | Perlakuan di proyek ini |
|---|---|
| Palet, tipografi, radius, header card, tile mosaik, grain | **Diadopsi** |
| Marquee mosaik 3 kolom bergulir | **Hanya di hero landing** (`/`). Halaman lain scroll normal. |
| Viewport-locked tanpa scroll, canvas 1280×800 di-scale | **Hanya hero landing desktop**. Halaman app (katalog, dashboard, checkout) **wajib scroll normal & responsif standar**. |
| 1 file `index.html`, tanpa library | **Tidak berlaku** — proyek memakai stack §5.1. |
| URL CloudFront & teks "ATRIUM MTL" | **Jangan dipakai.** Ganti dengan aset & brand apotik (`lib/brand.ts`). |
| 5 mode responsif (desk/tab-l/tab-p/mob/mob-l) | **Disederhanakan** ke breakpoint Tailwind (lihat §10.6). |

### 10.2 Design tokens (taruh di `tailwind.config.ts` + CSS variables)
```css
:root{
  --paper:#f5f4ef;  --ink:#0f0f0e;
  --card-dark:#151515; --card-cream:#f9f6f1;
  --red:#ef5d44; --yellow:#fcdd71; --blue:#9fd5f7;
  --nav-bg:#ffffff; --nav-fg:var(--ink); --nav-muted:#62615d;
  --nav-line:rgba(15,15,14,.08); --nav-rule:rgba(15,15,14,.16);
  --nav-search:#e8e7e2; --nav-cta:var(--ink); --nav-cta-fg:#fff;
  --r:22px; --gap:13px;
  --display:"Archivo","Arial Black",Impact,system-ui,sans-serif;
  --sans:"Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
}
```
Tambahan semantik untuk app (selaras palet): `--ok:#2f9e6b`, `--warn:var(--yellow)`, `--danger:var(--red)`, `--info:var(--blue)`.

### 10.3 Tipografi
- **Display (judul, logo, angka besar):** Archivo **900**, uppercase, `letter-spacing:-.05em` s.d. `-.06em` untuk headline besar, `font-stretch` ±85% untuk logo, stroke tipis ~`.35px` (logo) / ~`1.1px` (h1 hero) via `-webkit-text-stroke`. Hero h1 desktop: **80px / line-height 75px**.
- **Body/UI:** Inter 400/500/600. Body 16px; teks hero paragraf 18px/26.6px.
- `font-display: swap` (boleh `block` hanya untuk hero). Antialiased + `text-rendering: geometricPrecision`.

### 10.4 Komponen inti
- **Header card (`<SiteHeader>`):** putih, `left/right: 40px` di desktop, sudut bawah `22px`, `box-shadow: 0 0 0 1px var(--nav-line), 0 16px 36px -24px rgba(15,15,14,.30)`. Baris utilitas (tinggi 40px, border-bottom): telepon toko, tautan sekunder, tombol cari 39×39 `#e8e7e2` (radius `5px 0 0 5px`). Baris utama: logo, nav, ikon keranjang + lonceng, CTA pill hitam. Di mobile: Logo | Menu, sisanya di panel buka-tutup (Escape/klik luar menutup; fokus ke item pertama).
  - Header **per peran:** Customer (Produk, Pesanan, Keranjang, Notifikasi), staf/kurir/admin memakai shell dashboard (sidebar/top-tabs) dengan **gaya yang sama** (tile, pill, radius 22).
- **Pill CTA:** hitam, radius 22px, teks putih; ikon lingkaran 64px (atau 32px pada tautan sekunder) dengan panah/tiket diputar -45°.
- **Tile:** `border-radius: var(--r)`; varian `red | yellow | blue | cream | dark | photo`. `cream` inset 1px `#e9e6df`; `dark` inset 1px `rgba(255,255,255,.14)`. **Grain overlay** pada tile solid: pseudo-element `::after` dengan tekstur noise (buat SVG `feTurbulence` lokal di `/public/grain.svg`), opacity `.13` `mix-blend-mode:multiply` (`.dark`: `.035` `screen`).
- **Kartu produk = tile:** warna tile berdasarkan kategori (rotasi red/yellow/blue/cream), gambar produk di tengah, nama (Archivo uppercase kecil), harga tebal, badge golongan obat, tombol `+` bulat.
- **Badge status pesanan:** pill kecil berwarna (PENDING=yellow, PROCESSING/PACKED=blue, ON_DELIVERY=ink, DELIVERED=ok, CANCELLED/FAILED=red).
- **Timeline tracking:** garis vertikal, titik bulat, event terbaru di atas dengan waktu relatif + waktu absolut.
- **Tabel data (dashboard):** baris rapat, header uppercase kecil muted, zebra halus, aksi sebagai pill ghost.
- **Focus ring:** `outline: 2px solid #3b82f6; outline-offset: 3px` pada `:focus-visible`.
- **Form:** input radius 14px, border `--nav-rule`, label uppercase kecil, error merah di bawah field.

### 10.5 Hero landing (adaptasi)
- Kiri (desktop; `left:86px`, lebar ±480px): h1 empat baris uppercase, mis. **"OBAT TEPAT / SAMPAI / TEPAT / WAKTU"** (boleh ubah, tetap ≤4 baris pendek) + paragraf 18px (+ satu frasa **bold**) + CTA: pill **"Belanja Sekarang"** + tautan **"Unggah Resep"**.
- Kanan: **mosaik 3 kolom** (`--col:205.33px`, `--gap:13px`, `--pitch:282.5px`) berisi tile produk/ilustrasi + blok warna; tiap kolom 5 sel yang **diduplikasi sekali via JS** lalu dianimasikan `translate3d(0,0,0) → (0,-50%,0)` selama **14.6s linear infinite**; kolom tengah arah berlawanan (`colUp`). Offset top kolom: c1 `86px`, c2 `-11.5px`, c3 `86.5px`. Grid berada **di bawah** header (z-index lebih rendah) sehingga header menimpa sebagian.
- `prefers-reduced-motion: reduce` → matikan animasi kolom & entrance.
- **Entrance sekali saat load** (lewati bila reduced-motion): header turun (0.95s, ease `cubic-bezier(.16,1,.3,1)`), tiap baris h1 naik dari 110% (1s, stagger .085s), paragraf & CTA naik, kolom mosaik fade/slide masuk lalu marquee berjalan. Gunakan Web Animations API atau CSS; tambahkan safety-timeout 4 detik yang menghapus state `intro`.
- Layar lebar: tambah kolom ekstra kiri (`x1..x3`) bila ruang cukup (opsional, kerjakan terakhir).
- Di bawah breakpoint `md`: hero menumpuk (teks di atas, mosaik band tinggi ±40svh di bawah), animasi tetap jalan.

### 10.6 Responsif
- Breakpoint: `sm 640`, `md 768`, `lg 1024`, `xl 1280`. Desain **mobile-first**; dashboard kurir **dioptimalkan untuk layar ponsel** (target sentuh ≥ 44px).
- Safe-area: `viewport-fit=cover` + `env(safe-area-inset-*)` pada header & bar bawah.
- Tidak ada scroll horizontal pada body; tabel lebar di dalam kontainer `overflow-x:auto`.

### 10.7 Bahasa & copy
- UI **Bahasa Indonesia**; angka format `id-ID` (`Rp 25.000`), tanggal `4 Des 2026, 14:05`.
- Microcopy singkat, jelas, nada ramah-profesional. Pesan error menyebut penyebab + langkah berikutnya.

### 10.8 Aksesibilitas
Landmark & `aria-label` pada nav ("Navigasi utama", "Tautan berguna"), grid dekoratif `aria-hidden`, kontras teks ≥ 4.5:1, semua gambar punya `alt`, status tidak hanya dibedakan warna (sertakan teks/ikon), dialog dapat ditutup dengan Escape dan menjebak fokus.

---

## 11. Non-Functional Requirements
- **Performa:** LCP < 2.5s lokal; gambar `next/image`; query dengan `select` seperlunya; indeks pada kolom filter/laporan (§5.4); laporan memakai function SQL (agregasi di DB), bukan menarik semua baris ke Node.
- **Keandalan:** operasi stok, order, opname **atomik** di dalam Postgres function.
- **Kualitas kode:** TypeScript strict, ESLint + Prettier, tanpa `any` tak beralasan, komponen UI kecil & reusable, types dari `supabase gen types`.
- **DX:** `README.md` berisi setup Supabase (buat project / `supabase start`), `npm i`, `supabase db push`, `npm run seed`, `npm run dev`, daftar akun demo, diagram alur status, bagian "Asumsi".
- **Env:** `.env.example` lengkap; secret tidak boleh di-commit.

---

## 12. Skenario Demo (untuk presentasi dosen)
1. **Customer** login → cari "paracetamol" + 1 obat keras → keranjang → checkout, unggah resep → Bayar Demo → sukses.
2. **Pegawai** melihat dashboard & antrean → **setujui resep** → proses → packing → **assign Kurir 1**.
3. **Kurir** login (ponsel/responsive) → ambil paket → mulai antar.
4. **Customer** membuka detail pesanan → timeline & notifikasi **berubah otomatis (Realtime)** tanpa refresh.
5. **Kurir** selesai + nama penerima → **Customer** melihat `DELIVERED`.
6. **Pegawai** upload foto produk baru, lakukan **stock opname** (ada selisih kecil → langsung `APPLIED`; selisih besar → `PENDING_APPROVAL`).
7. **Admin** menyetujui opname, membuka dashboard (**produk terpopuler**, omzet), **mengekspor laporan** penjualan ke XLSX & CSV, membuka audit log (semua langkah termasuk ekspor tercatat), nonaktifkan user, demo override status.
8. Bonus: peringatan stok hampir habis / hampir kedaluwarsa dan pembatalan yang mengembalikan stok.

---

## 13. Definition of Done (checklist)
- [ ] Empat peran login & diarahkan ke dashboard yang benar; akses lintas peran **ditolak di level RLS** (tes `rls.test.ts`: customer A tak bisa baca order B, kurir tak bisa baca order kurir lain, customer tak bisa menulis ke `orders`/`stock_batches`/`product-images`).
- [ ] Semua transisi §6.1 berjalan; transisi ilegal ditolak (tes).
- [ ] FEFO, pengembalian stok, ledger invarian benar (tes); stok tak pernah negatif; checkout paralel pada stok terakhir hanya satu yang berhasil.
- [ ] Checkout obat keras tanpa resep gagal; resep ditolak/diunggah ulang berfungsi.
- [ ] Tracking customer ter-update via Realtime ≤ 3 detik setelah aksi kurir (fallback polling 15 dtk).
- [ ] Stock opname: alur penuh §7.6 termasuk drift, threshold approval, apply atomik, riwayat.
- [ ] Upload foto produk: multi-foto, foto utama, hapus, kompresi, placeholder; non-staf ditolak.
- [ ] Dashboard pegawai & admin menampilkan KPI, **produk terpopuler**, low stock, near expiry sesuai §7.5.
- [ ] Ekspor CSV & XLSX berfungsi untuk laporan R1–R8 sesuai hak peran; total ekspor = total preview; ekspor tercatat di audit log.
- [ ] Semua halaman bebas error konsol, responsif di 375px / 768px / 1280px.
- [ ] Hero landing mengikuti §10.5; `prefers-reduced-motion` dihormati.
- [ ] Seed berjalan dari DB kosong; skenario §12 lancar tanpa data manual.
- [ ] `service_role` key tidak ada di bundle klien (cek `next build` output / grep).
- [ ] `README.md` lengkap; `npm run build` & `npm test` hijau.

---

## 14. Task & Prioritas untuk Agent

Daftar task lengkap ada di **`TASKS.md`** (milestone **M0–M12**, tiap task punya ID, prioritas **P0–P3**, ukuran, dependensi, dan kriteria selesai). Ringkasan:

| Milestone | Isi | Prioritas |
|---|---|---|
| M0 | Fondasi: Next.js, Supabase, migrasi, token desain | P0 |
| M1 | Auth, RBAC, RLS | P0 |
| M2 | Domain core di Postgres (FEFO, order, state machine, RPC) | P0 |
| M3 | Katalog, manajemen produk, **upload foto** | P0/P1 |
| M4 | Alur customer (keranjang → checkout → pesanan) | P0 |
| M5 | Operasional pegawai | P0 |
| M6 | Kurir + **tracking realtime** | P0 |
| M7 | **Stock opname** | P0/P1 |
| M8 | **Dashboard, produk terpopuler, laporan & ekspor** | P0/P1 |
| M9 | Kontrol admin | P1 |
| M10 | Landing hero & polish visual | P1/P2 |
| M11 | Hardening & delivery | P0/P1 |
| M12 | Nice-to-have | P3 |

### Aturan kerja agent
- Kerjakan **satu milestone penuh & berjalan** sebelum lanjut; dalam milestone, urutkan **P0 → P1 → P2 → P3**. Jangan membiarkan fitur setengah jadi.
- Setiap task selesai = kriteria "Done when" terpenuhi + tes terkait hijau + commit kecil dengan pesan `M3-06: product photo upload`.
- Tandai status di `TASKS.md` (`[ ]` → `[~]` → `[x]`) setiap selesai.
- Jangan menambah dependensi besar tanpa alasan (boleh: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `exceljs`, `recharts`, `date-fns`, `vitest`, `clsx`).
- Semua teks UI Bahasa Indonesia; semua identifier kode Bahasa Inggris.
- Jangan hardcode warna/ukuran di luar token §10.2.
- Logika bisnis penting **hanya** di Postgres function (satu sumber kebenaran); TypeScript hanya memanggil & menampilkan.
- Bila ambiguitas: pilih opsi paling sederhana yang konsisten dengan dokumen ini, catat di `README.md` bagian "Asumsi".
- Jangan menyalin aset/URL/brand dari referensi desain; hanya bahasa visualnya.
