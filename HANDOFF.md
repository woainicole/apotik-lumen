# HANDOFF — Apotik Lumen

> **USANG (5 Des 2026).** Isi di bawah menggambarkan kondisi awal saat PAUSED. Sebagian besar milestone M0–M11 sudah dikerjakan (lihat `TASKS.md`). Untuk status audit terkini baca `AUDIT-HEURISTIK.md`.

Status: **PAUSED** oleh user pada 4 Des 2026. Lanjutkan dari sini.

## Yang sudah ada

Scaffold awal M0 (belum dijalankan/diuji):

```
package.json          Next 15.1.6, React 19, TS strict, Tailwind 3, supabase-js/ssr,
                      zod, exceljs, recharts, date-fns, clsx, vitest, tsx
tsconfig.json         strict, path alias @/*
next.config.mjs       remotePatterns Supabase Storage (local 127.0.0.1:54321 + *.supabase.co)
tailwind.config.ts    token warna/radius/font dari PRD §10.2
postcss.config.mjs
app/globals.css       CSS variables, komponen dasar (tile, grain, pill, field, data-table, badge)
public/grain.svg      tekstur noise lokal
lib/brand.ts          brand + disclaimer + rekening dummy
lib/money.ts          formatRupiah / formatNumber / parseRupiah
lib/date.ts           formatDateTime id-ID, timeAgo, isoDate (Asia/Jakarta)
lib/roles.ts          tipe role + redirect home per peran
lib/supabase/client.ts
lib/supabase/server.ts
lib/supabase/admin.ts       (service_role, server-only)
lib/supabase/middleware.ts  (refresh sesi)
```

Belum ada: `node_modules` terpasang (npm install sempat berjalan di background),
`app/layout.tsx`, halaman apa pun, migrasi SQL, seed, tes, README, `.env`.

## Environment

- Working dir: `D:\semester-7\apotik` (bukan git repo)
- Node v26.2.0, npm 10.8.1, Docker 28 terpasang
- Docker Desktop sempat dijalankan; engine belum stabil saat pause. Cek dengan
  `docker ps`. Jika gagal: buka Docker Desktop manual, tunggu sampai "Engine running".
- `npx supabase --version` → 3.5.0. **Tidak ada access token** di `~/.supabase`,
  jadi gunakan Supabase lokal (`supabase start`) atau isi kredensial hosted.

## Langkah lanjut (urutan PRD/TASKS)

1. `npm install` lalu `npx supabase init` + `supabase start`.
2. Tulis `supabase/migrations/0001_schema.sql` (PRD §5.4) + trigger.
3. `0002_rls.sql`: semua RLS policy §5.6 + trigger blokir UPDATE `orders.status` /
   `stock_batches.quantity` + `current_role()`.
4. `0003_domain.sql`: view `v_product_stock`, `allocate_fefo`, `create_order`,
   `transition_order`, `pay_simulated`, `confirm_transfer`, `review_prescription`,
   `assign_courier`, `receive_batch`, `adjust_stock`, `cancel_expired_orders`.
5. `0004_opname_reports.sql`: RPC opname + `popular_products` + report functions.
6. `scripts/seed.ts` (akun demo, 8 kategori, ±40 produk, batch, 5–6 zona, ±30 order,
   2 opname) — idempoten.
7. `app/layout.tsx` (font Archivo+Inter via next/font), middleware route-guard,
   halaman auth (`/login`, `/register`), lalu M3–M9 sesuai TASKS.md.
8. Tes: `tests/money.test.ts`, `tests/rls.test.ts`, `tests/order-machine.test.ts`,
   `tests/stock.test.ts`, `tests/opname.test.ts`, `tests/export.test.ts`.
9. README (setup, akun demo, diagram status, asumsi).

## Catatan keputusan

- Next.js 15 (bukan 14) karena Node 26; PRD mengizinkan "14+".
- Tailwind v3 dengan `tailwind.config.ts` (bukan v4) agar token §10.2 eksplisit.
- Supabase lokal dipakai untuk demo/tes; env nanti di `.env.example`/`.env.local`.
- Semua logika stok/order/opname WAJIB di Postgres function (PRD §5.3).

## Definition of Done yang belum dicapai

Semua milestone M0–M12 masih terbuka. `TASKS.md` belum diubah statusnya.
File PRD.md & TASKS.md masih di root proyek.
