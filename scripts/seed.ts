/**
 * Seed demo Apotik Lumen.
 * Jalankan: npm run seed
 *
 * Idempoten: akun, kategori, produk, batch, gambar, pesanan, dan opname
 * dicek dulu sebelum dibuat. Aman dijalankan berulang.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib ada di .env.local");
  process.exit(1);
}

const db = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PASSWORD = "Demo1234!";
const TZ = "Asia/Jakarta";

function loadEnv() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}

function must<T>(res: { data: T; error: { message: string } | null }, label: string): T {
  if (res.error) throw new Error(`${label}: ${res.error.message}`);
  return res.data;
}

function isoDateJakarta(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

function addDays(base: Date, days: number) {
  return new Date(base.getTime() + days * 86_400_000);
}

function clampPast(d: Date) {
  const max = Date.now() - 5 * 60_000;
  return d.getTime() > max ? new Date(max) : d;
}

// ---------------------------------------------------------------- akun demo
const ACCOUNTS = [
  { email: "customer@lumen.test", full_name: "Rina Customer", phone: "081200000001", role: "CUSTOMER" },
  { email: "customer2@lumen.test", full_name: "Budi Pembeli", phone: "081200000002", role: "CUSTOMER" },
  { email: "pegawai@lumen.test", full_name: "Sari Pegawai", phone: "081200000003", role: "PEGAWAI" },
  { email: "kurir@lumen.test", full_name: "Andi Kurir", phone: "081200000004", role: "KURIR" },
  { email: "kurir2@lumen.test", full_name: "Dewi Kurir", phone: "081200000005", role: "KURIR" },
  { email: "admin@lumen.test", full_name: "Pak Admin", phone: "081200000006", role: "ADMIN" },
] as const;

type Role = (typeof ACCOUNTS)[number]["role"];

async function seedAccounts() {
  const listRes = await db.auth.admin.listUsers({ perPage: 1000 });
  if (listRes.error) throw new Error(`list users: ${listRes.error.message}`);
  const list = listRes.data;
  const byEmail = new Map(list.users.map((u) => [u.email?.toLowerCase(), u]));
  const ids: Record<string, string> = {};

  for (const account of ACCOUNTS) {
    let user = byEmail.get(account.email);
    if (!user) {
      const created = await db.auth.admin.createUser({
        email: account.email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: account.full_name, phone: account.phone },
      });
      if (created.error || !created.data.user) {
        throw new Error(`create ${account.email}: ${created.error?.message ?? "unknown"}`);
      }
      user = created.data.user;
      console.log(`  + akun ${account.email}`);
    }
    ids[account.email] = user.id;

    must(
      await db.from("profiles").upsert(
        {
          id: user.id,
          full_name: account.full_name,
          phone: account.phone,
          role: account.role as Role,
          is_active: true,
        },
        { onConflict: "id" }
      ),
      `profile ${account.email}`
    );
  }
  return ids;
}

// ---------------------------------------------------------------- kategori
const CATEGORIES = [
  { name: "Obat Bebas", slug: "obat-bebas" },
  { name: "Obat Bebas Terbatas", slug: "obat-bebas-terbatas" },
  { name: "Obat Keras", slug: "obat-keras" },
  { name: "Vitamin & Suplemen", slug: "vitamin-suplemen" },
  { name: "Alat Kesehatan", slug: "alat-kesehatan" },
  { name: "Perawatan Tubuh", slug: "perawatan-tubuh" },
  { name: "Ibu & Anak", slug: "ibu-anak" },
  { name: "Herbal & Tradisional", slug: "herbal-tradisional" },
];

// ---------------------------------------------------------------- produk
type SeedProduct = {
  sku: string;
  name: string;
  category: string;
  drug_class: "BEBAS" | "BEBAS_TERBATAS" | "KERAS" | "NON_OBAT";
  price: number;
  cost: number;
  unit: string;
  reorder: number;
  description: string;
  composition?: string;
  dosage?: string;
  warning?: string;
  manufacturer: string;
};

const PRODUCTS: SeedProduct[] = [
  // Obat bebas
  { sku: "PRC-500", name: "Paracetamol 500mg", category: "obat-bebas", drug_class: "BEBAS", price: 8500, cost: 5200, unit: "strip", reorder: 20, description: "Obat penurun demam dan pereda nyeri ringan hingga sedang.", composition: "Paracetamol 500 mg", dosage: "Dewasa: 1 tablet tiap 4–6 jam, maksimal 4 g/hari.", warning: "Jangan melebihi dosis. Hati-hati pada gangguan hati.", manufacturer: "Kimia Farma" },
  { sku: "IBU-400", name: "Ibuprofen 400mg", category: "obat-bebas", drug_class: "BEBAS", price: 12000, cost: 7800, unit: "strip", reorder: 15, description: "Antiinflamasi nonsteroid untuk nyeri dan peradangan.", composition: "Ibuprofen 400 mg", dosage: "Dewasa: 1 tablet 3 kali sehari sesudah makan.", warning: "Minum sesudah makan. Hindari pada tukak lambung.", manufacturer: "Hexpharm Jaya" },
  { sku: "ASP-100", name: "Aspirin 100mg", category: "obat-bebas", drug_class: "BEBAS", price: 9500, cost: 6000, unit: "strip", reorder: 10, description: "Dosis rendah untuk pengencer darah sesuai anjuran dokter.", composition: "Asetilsalisilat 100 mg", dosage: "1 tablet sehari atau sesuai resep.", warning: "Tidak untuk anak di bawah 12 tahun.", manufacturer: "Bayer" },
  { sku: "ANT-DOEN", name: "Antasida DOEN", category: "obat-bebas", drug_class: "BEBAS", price: 7000, cost: 4200, unit: "strip", reorder: 20, description: "Meredakan nyeri lambung dan rasa perih akibat asam berlebih.", composition: "Aluminium hidroksida, magnesium hidroksida", dosage: "1–2 tablet dikunyah sebelum makan.", warning: "Konsumsi maksimal 2 minggu tanpa konsultasi.", manufacturer: "Indofarma" },
  { sku: "ORL-200", name: "Oralit 200ml", category: "obat-bebas", drug_class: "BEBAS", price: 6000, cost: 3500, unit: "botol", reorder: 24, description: "Mengganti cairan dan elektrolit saat diare.", composition: "Natrium klorida, kalium klorida, glukosa", dosage: "Minum sedikit-sedikit setelah setiap BAB cair.", manufacturer: "Otsuka" },
  { sku: "MKP-30", name: "Minyak Kayu Putih 30ml", category: "obat-bebas", drug_class: "BEBAS", price: 22000, cost: 15000, unit: "botol", reorder: 12, description: "Membantu meredakan perut kembung dan masuk angin.", composition: "Minyak kayu putih", dosage: "Oleskan pada bagian yang terasa tidak nyaman.", warning: "Hanya untuk pemakaian luar.", manufacturer: "Cap Lang" },
  { sku: "BET-15", name: "Betadine 15ml", category: "obat-bebas", drug_class: "NON_OBAT", price: 18000, cost: 12000, unit: "botol", reorder: 12, description: "Antiseptik povidone iodine untuk luka luar.", composition: "Povidone iodine 10%", dosage: "Oleskan pada luka 2–3 kali sehari.", warning: "Hindari kontak dengan mata.", manufacturer: "Mundipharma" },
  { sku: "ALK-70", name: "Alkohol 70% 100ml", category: "obat-bebas", drug_class: "NON_OBAT", price: 12000, cost: 7000, unit: "botol", reorder: 18, description: "Antiseptik untuk membersihkan permukaan dan tangan.", dosage: "Gunakan secukupnya pada area yang ingin dibersihkan.", warning: "Mudah terbakar, jauhkan dari api.", manufacturer: "Onemed" },
  { sku: "PLS-10", name: "Plester Hansaplast", category: "obat-bebas", drug_class: "NON_OBAT", price: 14000, cost: 9000, unit: "box", reorder: 15, description: "Plester luka tahan air isi 10 lembar.", manufacturer: "Beiersdorf" },

  // Bebas terbatas
  { sku: "CTM-4", name: "CTM 4mg", category: "obat-bebas-terbatas", drug_class: "BEBAS_TERBATAS", price: 6500, cost: 3800, unit: "strip", reorder: 20, description: "Antihistamin untuk meredakan alergi dan gatal.", composition: "Klorfeniramin maleat 4 mg", dosage: "Dewasa: 1 tablet 3 kali sehari.", warning: "Menyebabkan kantuk. Jangan mengemudi setelah minum.", manufacturer: "Kimia Farma" },
  { sku: "ATM-10", name: "Antimo 10mg", category: "obat-bebas-terbatas", drug_class: "BEBAS_TERBATAS", price: 7500, cost: 4500, unit: "strip", reorder: 16, description: "Mencegah dan mengatasi mual serta mabuk perjalanan.", composition: "Dimenhidrinat 10 mg", dosage: "1 tablet 30 menit sebelum perjalanan.", warning: "Dapat menyebabkan kantuk.", manufacturer: "Kimia Farma" },
  { sku: "DCG-1", name: "Decolgen", category: "obat-bebas-terbatas", drug_class: "BEBAS_TERBATAS", price: 9000, cost: 6000, unit: "strip", reorder: 20, description: "Meredakan gejala pilek dan hidung tersumbat.", composition: "Paracetamol, pseudoefedrin, klorfeniramin", dosage: "1 tablet 3 kali sehari.", warning: "Tidak untuk penderita hipertensi berat.", manufacturer: "Tempo Scan" },
  { sku: "INS-7", name: "Insto Tetes Mata", category: "obat-bebas-terbatas", drug_class: "BEBAS_TERBATAS", price: 16000, cost: 10500, unit: "botol", reorder: 10, description: "Tetes mata untuk mata merah dan iritasi ringan.", dosage: "1–2 tetes pada mata yang teriritasi.", warning: "Jangan digunakan lebih dari 3 hari berturut-turut.", manufacturer: "Combiphar" },
  { sku: "KMX-1", name: "Komix Herbal", category: "obat-bebas-terbatas", drug_class: "BEBAS_TERBATAS", price: 5000, cost: 3000, unit: "sachet", reorder: 30, description: "Sirup herbal untuk meredakan batuk dan tenggorokan.", dosage: "1 sachet, diminum langsung.", manufacturer: "Bintang Toedjoe" },

  // Obat keras
  { sku: "AMX-500", name: "Amoxicillin 500mg", category: "obat-keras", drug_class: "KERAS", price: 25000, cost: 17000, unit: "strip", reorder: 12, description: "Antibiotik penisilin untuk infeksi bakteri.", composition: "Amoxicillin trihydrate 500 mg", dosage: "Sesuai resep dokter, biasanya 3 kali sehari.", warning: "Habiskan sesuai resep. Jangan digunakan tanpa indikasi.", manufacturer: "Kimia Farma" },
  { sku: "AZT-500", name: "Azithromycin 500mg", category: "obat-keras", drug_class: "KERAS", price: 38000, cost: 27000, unit: "strip", reorder: 8, description: "Antibiotik makrolid untuk infeksi saluran napas.", dosage: "Sesuai resep dokter.", warning: "Minum pada waktu yang sama setiap hari.", manufacturer: "Dexa Medica" },
  { sku: "MTF-500", name: "Metformin 500mg", category: "obat-keras", drug_class: "KERAS", price: 18000, cost: 11000, unit: "strip", reorder: 15, description: "Obat oral untuk diabetes tipe 2.", dosage: "Sesuai resep, diminum bersama makan.", warning: "Pantau fungsi ginjal secara berkala.", manufacturer: "Hexpharm Jaya" },
  { sku: "AML-10", name: "Amlodipine 10mg", category: "obat-keras", drug_class: "KERAS", price: 15000, cost: 9000, unit: "strip", reorder: 15, description: "Antihipertensi golongan calcium channel blocker.", dosage: "1 tablet sekali sehari, sesuai resep.", warning: "Jangan menghentikan obat tanpa konsultasi.", manufacturer: "Dexa Medica" },
  { sku: "SMV-20", name: "Simvastatin 20mg", category: "obat-keras", drug_class: "KERAS", price: 20000, cost: 12500, unit: "strip", reorder: 10, description: "Menurunkan kolesterol LDL dan trigliserida.", dosage: "1 tablet malam hari sesuai resep.", warning: "Hindari konsumsi jeruk nipis berlebihan.", manufacturer: "Kimia Farma" },
  { sku: "CTZ-10", name: "Cetirizine 10mg", category: "obat-keras", drug_class: "KERAS", price: 14000, cost: 8500, unit: "strip", reorder: 12, description: "Antihistamin untuk rhinitis alergi dan urtikaria.", dosage: "1 tablet sekali sehari.", warning: "Dapat menyebabkan kantuk ringan.", manufacturer: "Dexa Medica" },
  { sku: "OMP-20", name: "Omeprazole 20mg", category: "obat-keras", drug_class: "KERAS", price: 22000, cost: 14000, unit: "strip", reorder: 12, description: "Penghambat pompa proton untuk tukak lambung.", dosage: "1 kapsul sebelum makan pagi.", warning: "Minum sebelum makan untuk hasil optimal.", manufacturer: "Dexa Medica" },
  { sku: "SLB-INH", name: "Salbutamol Inhaler", category: "obat-keras", drug_class: "KERAS", price: 85000, cost: 65000, unit: "inhaler", reorder: 5, description: "Bronkodilator untuk serangan asma.", dosage: "1–2 semprot saat sesak, sesuai resep.", warning: "Segera cari bantuan bila sesak tidak membaik.", manufacturer: "GSK" },
  { sku: "DXM-05", name: "Dexamethasone 0.5mg", category: "obat-keras", drug_class: "KERAS", price: 11000, cost: 6500, unit: "strip", reorder: 10, description: "Kortikosteroid untuk peradangan berat.", dosage: "Sesuai resep dokter.", warning: "Tidak untuk penggunaan jangka panjang tanpa pengawasan.", manufacturer: "Kimia Farma" },
  { sku: "CPT-25", name: "Captopril 25mg", category: "obat-keras", drug_class: "KERAS", price: 16000, cost: 9500, unit: "strip", reorder: 10, description: "ACE inhibitor untuk hipertensi dan gagal jantung.", dosage: "Sesuai resep dokter.", warning: "Pantau tekanan darah dan kalium.", manufacturer: "Indofarma" },
  { sku: "CPF-500", name: "Ciprofloxacin 500mg", category: "obat-keras", drug_class: "KERAS", price: 28000, cost: 19000, unit: "strip", reorder: 8, description: "Antibiotik fluorokuinolon untuk infeksi saluran kemih.", dosage: "Sesuai resep dokter.", warning: "Hindari sinar matahari berlebihan.", manufacturer: "Hexpharm Jaya" },
  { sku: "RNT-150", name: "Ranitidine 150mg", category: "obat-keras", drug_class: "KERAS", price: 13000, cost: 8000, unit: "strip", reorder: 10, description: "Penghambat asam lambung untuk gastritis.", dosage: "2 kali sehari sesuai resep.", warning: "Konsultasikan bila gejala berlanjut.", manufacturer: "Hexpharm Jaya" },

  // Vitamin
  { sku: "VTC-1000", name: "Vitamin C 1000mg", category: "vitamin-suplemen", drug_class: "NON_OBAT", price: 35000, cost: 24000, unit: "botol", reorder: 12, description: "Suplemen vitamin C untuk daya tahan tubuh.", composition: "Ascorbic acid 1000 mg", dosage: "1 tablet effervescent sehari.", manufacturer: "Redoxon" },
  { sku: "VTD-1000", name: "Vitamin D3 1000 IU", category: "vitamin-suplemen", drug_class: "NON_OBAT", price: 42000, cost: 30000, unit: "botol", reorder: 10, description: "Suplemen vitamin D3 untuk kesehatan tulang.", dosage: "1 softgel sehari sesudah makan.", manufacturer: "Blackmores" },
  { sku: "MVT-30", name: "Multivitamin Adult", category: "vitamin-suplemen", drug_class: "NON_OBAT", price: 55000, cost: 40000, unit: "botol", reorder: 10, description: "Multivitamin lengkap untuk dewasa.", dosage: "1 tablet sehari.", manufacturer: "Centrum" },
  { sku: "ZNC-20", name: "Zinc 20mg", category: "vitamin-suplemen", drug_class: "NON_OBAT", price: 25000, cost: 16000, unit: "strip", reorder: 12, description: "Suplemen zinc untuk membantu penyembuhan.", dosage: "1 tablet sehari sesudah makan.", manufacturer: "Sanbe" },
  { sku: "OMG-3", name: "Omega-3 Fish Oil", category: "vitamin-suplemen", drug_class: "NON_OBAT", price: 68000, cost: 50000, unit: "botol", reorder: 8, description: "Minyak ikan kaya EPA dan DHA.", dosage: "1 softgel 1–2 kali sehari.", manufacturer: "Nature's Health" },

  // Alat kesehatan
  { sku: "TRM-DGT", name: "Termometer Digital", category: "alat-kesehatan", drug_class: "NON_OBAT", price: 65000, cost: 45000, unit: "pcs", reorder: 6, description: "Termometer digital dengan alarm demam.", manufacturer: "Omron" },
  { sku: "TNS-DGT", name: "Tensimeter Digital", category: "alat-kesehatan", drug_class: "NON_OBAT", price: 285000, cost: 220000, unit: "pcs", reorder: 3, description: "Monitor tekanan darah lengan atas otomatis.", manufacturer: "Omron" },
  { sku: "MSK-3PLY", name: "Masker Medis 3ply", category: "alat-kesehatan", drug_class: "NON_OBAT", price: 28000, cost: 18000, unit: "box", reorder: 20, description: "Masker medis 3 lapis isi 50 lembar.", manufacturer: "Sensi" },
  { sku: "HSN-100", name: "Handsanitizer 100ml", category: "alat-kesehatan", drug_class: "NON_OBAT", price: 18000, cost: 11000, unit: "botol", reorder: 18, description: "Gel antiseptik tangan dengan alkohol 70%.", manufacturer: "Antis" },

  // Perawatan tubuh
  { sku: "SUN-50", name: "Sunscreen SPF50", category: "perawatan-tubuh", drug_class: "NON_OBAT", price: 78000, cost: 55000, unit: "tube", reorder: 10, description: "Tabir surya SPF50 PA++++ untuk kulit sensitif.", manufacturer: "Azarine" },
  { sku: "PLM-50", name: "Pelembab Wajah", category: "perawatan-tubuh", drug_class: "NON_OBAT", price: 62000, cost: 44000, unit: "tube", reorder: 10, description: "Pelembab harian dengan ceramide dan niacinamide.", manufacturer: "Cetaphil" },
  { sku: "SBN-ANT", name: "Sabun Antibakteri", category: "perawatan-tubuh", drug_class: "NON_OBAT", price: 24000, cost: 16000, unit: "botol", reorder: 15, description: "Sabun cair antibakteri untuk mandi.", manufacturer: "Dettol" },

  // Ibu & anak
  { sku: "DIA-M", name: "Diapers Bayi M", category: "ibu-anak", drug_class: "NON_OBAT", price: 72000, cost: 55000, unit: "pack", reorder: 10, description: "Popok bayi ukuran M isi 30 lembar.", manufacturer: "Merries" },
  { sku: "SUF-400", name: "Susu Formula 400g", category: "ibu-anak", drug_class: "NON_OBAT", price: 98000, cost: 78000, unit: "box", reorder: 8, description: "Susu formula lanjutan untuk anak 1–3 tahun.", manufacturer: "Morinaga" },
  { sku: "VTA-30", name: "Vitamin Anak", category: "ibu-anak", drug_class: "NON_OBAT", price: 45000, cost: 32000, unit: "botol", reorder: 10, description: "Multivitamin sirup untuk anak usia 1–12 tahun.", dosage: "1 sendok teh sehari.", manufacturer: "Curcuma" },

  // Herbal
  { sku: "TLA-12", name: "Tolak Angin Cair", category: "herbal-tradisional", drug_class: "NON_OBAT", price: 4000, cost: 2500, unit: "sachet", reorder: 40, description: "Jamu herbal untuk meredakan masuk angin.", composition: "Ekstrak jahe, mint, adas", dosage: "1 sachet 1–3 kali sehari.", manufacturer: "Sido Muncul" },
  { sku: "JKA-30", name: "Jamu Kunyit Asam", category: "herbal-tradisional", drug_class: "NON_OBAT", price: 18000, cost: 11000, unit: "botol", reorder: 12, description: "Minuman herbal kunyit asam segar.", manufacturer: "Nyonya Meneer" },
  { sku: "MDH-250", name: "Madu Hutan 250ml", category: "herbal-tradisional", drug_class: "NON_OBAT", price: 85000, cost: 65000, unit: "botol", reorder: 8, description: "Madu hutan murni tanpa tambahan gula.", manufacturer: "Honey Nusantara" },
  { sku: "THC-20", name: "Teh Herbal Chamomile", category: "herbal-tradisional", drug_class: "NON_OBAT", price: 32000, cost: 22000, unit: "box", reorder: 10, description: "Teh chamomile untuk membantu relaksasi.", manufacturer: "Twinings" },
];

function slugify(name: string) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

async function seedCategories() {
  const rows = must(
    await db.from("categories").upsert(CATEGORIES, { onConflict: "name" }).select("id,name,slug"),
    "categories"
  ) ?? [];
  const map: Record<string, string> = {};
  for (const c of rows) map[c.slug] = c.id;
  return map;
}

async function seedProducts(categoryBySlug: Record<string, string>) {
  const payload = PRODUCTS.map((p) => ({
    sku: p.sku,
    name: p.name,
    slug: slugify(p.name),
    description: p.description,
    composition: p.composition ?? null,
    dosage: p.dosage ?? null,
    warning: p.warning ?? null,
    manufacturer: p.manufacturer,
    drug_class: p.drug_class,
    requires_rx: p.drug_class === "KERAS",
    price: p.price,
    cost_price: p.cost,
    unit: p.unit,
    reorder_level: p.reorder,
    is_active: true,
    category_id: categoryBySlug[p.category],
  }));
  const rows = must(
    await db.from("products").upsert(payload, { onConflict: "sku" }).select("id,sku,name,price,cost_price,unit,reorder_level,requires_rx,drug_class"),
    "products"
  );
  return rows as {
    id: string;
    sku: string;
    name: string;
    price: number;
    cost_price: number | null;
    unit: string;
    reorder_level: number;
    requires_rx: boolean;
    drug_class: string;
  }[];
}

// ---------------------------------------------------------------- batch stok
type Batch = { id: string; product_id: string; batch_no: string; quantity: number; expiry_date: string };

async function seedBatches(products: { id: string; sku: string; reorder_level?: number }[]) {
  const existing = must(
    await db.from("stock_batches").select("id,product_id,batch_no,quantity,expiry_date"),
    "existing batches"
  ) as Batch[];
  const key = (productId: string, batchNo: string) => `${productId}:${batchNo}`;
  const byKey = new Map(existing.map((b) => [key(b.product_id, b.batch_no), b]));
  const today = new Date();

  let created = 0;
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    const defs = [
      { batch_no: `B${product.sku}-A`, quantity: 60 + ((i * 13) % 90), expiry_date: addDays(today, 240 + ((i * 17) % 300)) },
      { batch_no: `B${product.sku}-B`, quantity: 18 + ((i * 7) % 35), expiry_date: addDays(today, 40 + ((i * 11) % 50)) },
    ];
    // beberapa batch kedaluwarsa & stok tipis untuk demo status
    if (i % 9 === 0) defs.push({ batch_no: `B${product.sku}-X`, quantity: 8 + (i % 5), expiry_date: addDays(today, -5 - (i % 4)) });
    if (i % 7 === 3) defs[0].quantity = Math.max(2, (products[i].reorder_level ?? 6) - 3);

    for (const def of defs) {
      if (byKey.has(key(product.id, def.batch_no))) continue;
      const inserted = must(
        await db
          .from("stock_batches")
          .insert({ product_id: product.id, ...def, expiry_date: isoDateJakarta(def.expiry_date) })
          .select("id,product_id,batch_no,quantity,expiry_date")
          .single(),
        `batch ${def.batch_no}`
      ) as Batch;
      byKey.set(key(product.id, def.batch_no), inserted);
      must(
        await db.from("stock_movements").insert({
          product_id: product.id,
          batch_id: inserted.id,
          type: "INBOUND",
          qty_change: def.quantity,
          ref_type: "SEED",
          note: "Stok awal demo",
        }),
        `movement ${def.batch_no}`
      );
      created++;
    }
  }
  console.log(`  + ${created} batch baru`);
  return [...byKey.values()];
}

// ---------------------------------------------------------------- gambar SVG
const TONES = [
  ["#ef5d44", "#fbe0da"],
  ["#fcdd71", "#fff6d6"],
  ["#9fd5f7", "#e3f4ff"],
  ["#f9f6f1", "#ffffff"],
];

function placeholderSvg(name: string, tone: [string, string]) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="400" height="300" fill="${tone[1]}"/>
  <circle cx="200" cy="150" r="86" fill="${tone[0]}" opacity="0.9"/>
  <rect x="168" y="112" width="64" height="52" rx="12" fill="#151515" opacity="0.9"/>
  <rect x="194" y="92" width="12" height="92" rx="6" fill="#151515" opacity="0.9"/>
  <text x="200" y="268" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#151515" opacity="0.65">${initials}</text>
</svg>`;
}

async function seedImages(products: { id: string; sku: string; name: string }[]) {
  // pastikan bucket menerima SVG (demo placeholder)
  await db.storage.updateBucket("product-images", {
    public: true,
    fileSizeLimit: 2097152,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/svg+xml"],
  });

  const { data: existing } = await db.from("product_images").select("product_id").eq("is_primary", true);
  const have = new Set((existing ?? []).map((r) => r.product_id as string));

  let uploaded = 0;
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    if (have.has(p.id)) continue;
    const path = `seed/${p.sku}.svg`;
    const svg = placeholderSvg(p.name, TONES[i % TONES.length] as [string, string]);
    const up = await db.storage.from("product-images").upload(path, new Blob([svg], { type: "image/svg+xml" }), {
      contentType: "image/svg+xml",
      upsert: true,
    });
    if (up.error) {
      console.warn(`  ! upload ${p.sku}: ${up.error.message}`);
      continue;
    }
    must(
      await db.from("product_images").insert({ product_id: p.id, storage_path: path, sort_order: 0, is_primary: true }),
      `image ${p.sku}`
    );
    uploaded++;
  }
  console.log(`  + ${uploaded} foto placeholder`);
}

// ---------------------------------------------------------------- alamat
type Address = {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  street: string;
  district: string;
  city: string;
  postal_code: string;
  notes: string | null;
};

async function seedAddresses(ids: Record<string, string>) {
  const result: Record<string, Address> = {};
  const defs = [
    { email: "customer@lumen.test", label: "Rumah", recipient: "Rina Customer", phone: "081200000001", street: "Jl. Melati No. 12", district: "Kebayoran Baru", city: "Jakarta Selatan", postal_code: "12110", notes: "Pagar hijau, dekat warung." },
    { email: "customer2@lumen.test", label: "Kantor", recipient: "Budi Pembeli", phone: "081200000002", street: "Jl. Sudirman Kav. 21", district: "Setiabudi", city: "Jakarta Selatan", postal_code: "12920", notes: "Lantai 5, resepsionis." },
  ];
  for (const def of defs) {
    const userId = ids[def.email];
    const { email: _email, ...addressData } = def;
    const { data: existing } = await db.from("addresses").select("*").eq("user_id", userId).eq("label", def.label).maybeSingle();
    if (existing) {
      result[def.email] = existing as Address;
      continue;
    }
    const inserted = must(
      await db
        .from("addresses")
        .insert({ user_id: userId, ...addressData, is_default: true })
        .select("*")
        .single(),
      `address ${def.email}`
    );
    result[def.email] = inserted as Address;
  }
  return result;
}

async function seedZones() {
  must(
    await db.from("shipping_zones").upsert(
      [
        { district: "Kebayoran Baru", fee: 12000, eta_minutes: 45 },
        { district: "Setiabudi", fee: 15000, eta_minutes: 60 },
        { district: "Kebayoran Lama", fee: 18000, eta_minutes: 75 },
        { district: "Cilandak", fee: 20000, eta_minutes: 90 },
        { district: "Pasar Minggu", fee: 18000, eta_minutes: 80 },
        { district: "Tebet", fee: 15000, eta_minutes: 60 },
      ],
      { onConflict: "district" }
    ),
    "zones"
  );
}

// ---------------------------------------------------------------- pesanan
const STATUS_PLAN: { status: string; payment: string; paymentStatus: string; rx: boolean }[] = [
  { status: "DELIVERED", payment: "SIMULATED", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "COD", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "TRANSFER", paymentStatus: "PAID", rx: true },
  { status: "DELIVERED", payment: "SIMULATED", paymentStatus: "PAID", rx: true },
  { status: "DELIVERED", payment: "COD", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "TRANSFER", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "SIMULATED", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "COD", paymentStatus: "PAID", rx: true },
  { status: "DELIVERED", payment: "TRANSFER", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "SIMULATED", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "COD", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "SIMULATED", paymentStatus: "PAID", rx: true },
  { status: "ON_DELIVERY", payment: "COD", paymentStatus: "UNPAID", rx: false },
  { status: "ON_DELIVERY", payment: "SIMULATED", paymentStatus: "PAID", rx: false },
  { status: "PICKED_UP", payment: "TRANSFER", paymentStatus: "PAID", rx: false },
  { status: "ASSIGNED", payment: "COD", paymentStatus: "UNPAID", rx: false },
  { status: "PACKED", payment: "SIMULATED", paymentStatus: "PAID", rx: true },
  { status: "PACKED", payment: "TRANSFER", paymentStatus: "PAID", rx: false },
  { status: "PROCESSING", payment: "SIMULATED", paymentStatus: "PAID", rx: false },
  { status: "PROCESSING", payment: "TRANSFER", paymentStatus: "PAID", rx: true },
  { status: "AWAITING_REVIEW", payment: "SIMULATED", paymentStatus: "PAID", rx: false },
  { status: "AWAITING_REVIEW", payment: "COD", paymentStatus: "UNPAID", rx: false },
  { status: "AWAITING_REVIEW", payment: "TRANSFER", paymentStatus: "PENDING_CONFIRMATION", rx: true },
  { status: "PENDING_PAYMENT", payment: "SIMULATED", paymentStatus: "UNPAID", rx: false },
  { status: "PENDING_PAYMENT", payment: "TRANSFER", paymentStatus: "UNPAID", rx: false },
  { status: "DELIVERY_FAILED", payment: "COD", paymentStatus: "UNPAID", rx: false },
  { status: "CANCELLED", payment: "SIMULATED", paymentStatus: "REFUNDED", rx: false },
  { status: "CANCELLED", payment: "TRANSFER", paymentStatus: "REFUNDED", rx: false },
  { status: "DELIVERED", payment: "TRANSFER", paymentStatus: "PAID", rx: false },
  { status: "DELIVERED", payment: "SIMULATED", paymentStatus: "PAID", rx: false },
];

const EVENT_ORDER: Record<string, string[]> = {
  PENDING_PAYMENT: ["PENDING_PAYMENT"],
  AWAITING_REVIEW: ["PENDING_PAYMENT", "AWAITING_REVIEW"],
  PROCESSING: ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING"],
  PACKED: ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED"],
  ASSIGNED: ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED"],
  PICKED_UP: ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED", "PICKED_UP"],
  ON_DELIVERY: ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED", "PICKED_UP", "ON_DELIVERY"],
  DELIVERED: ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED", "PICKED_UP", "ON_DELIVERY", "DELIVERED"],
  DELIVERY_FAILED: ["PENDING_PAYMENT", "AWAITING_REVIEW", "PROCESSING", "PACKED", "ASSIGNED", "PICKED_UP", "ON_DELIVERY", "DELIVERY_FAILED"],
  CANCELLED: ["PENDING_PAYMENT", "CANCELLED"],
};

const EVENT_NOTE: Record<string, string> = {
  PENDING_PAYMENT: "Pesanan dibuat, menunggu pembayaran",
  AWAITING_REVIEW: "Pembayaran diterima, menunggu verifikasi",
  PROCESSING: "Pesanan sedang disiapkan",
  PACKED: "Pesanan selesai dikemas",
  ASSIGNED: "Kurir ditugaskan",
  PICKED_UP: "Paket diambil kurir",
  ON_DELIVERY: "Paket sedang diantar",
  DELIVERED: "Paket diterima",
  DELIVERY_FAILED: "Pengiriman gagal",
  CANCELLED: "Pesanan dibatalkan",
};

async function seedOrders(
  ids: Record<string, string>,
  addresses: Record<string, Address>,
  products: { id: string; sku: string; name: string; price: number; requires_rx: boolean }[],
  batches: Batch[]
) {
  const today = new Date();
  const customers = [
    { id: ids["customer@lumen.test"], address: addresses["customer@lumen.test"] },
    { id: ids["customer2@lumen.test"], address: addresses["customer2@lumen.test"] },
  ];
  const couriers = [ids["kurir@lumen.test"], ids["kurir2@lumen.test"]];
  const staff = ids["pegawai@lumen.test"];

  const batchByProduct = new Map<string, Batch[]>();
  for (const b of batches) {
    if (b.quantity <= 0) continue;
    const arr = batchByProduct.get(b.product_id) ?? [];
    arr.push(b);
    batchByProduct.set(b.product_id, arr);
  }
  for (const arr of batchByProduct.values()) arr.sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));

  const seqByDate = new Map<string, number>();
  let createdOrders = 0;
  let createdItems = 0;

  for (let i = 0; i < STATUS_PLAN.length; i++) {
    const plan = STATUS_PLAN[i];
    const daysAgo = (i * 7) % 30;
    const created = clampPast(new Date(today.getTime() - daysAgo * 86_400_000 - (i % 10) * 3_600_000));
    const dateKey = isoDateJakarta(created).replace(/-/g, "");
    const seq = (seqByDate.get(dateKey) ?? 0) + 1;
    seqByDate.set(dateKey, seq);
    const code = `LMN-${dateKey}-${String(seq).padStart(4, "0")}`;

    const existing = await db.from("orders").select("id").eq("code", code).maybeSingle();
    if (existing.data) continue;

    const customer = customers[i % customers.length];
    const courier = plan.status === "ASSIGNED" || plan.status === "PICKED_UP" || plan.status === "ON_DELIVERY" || plan.status === "DELIVERED" || plan.status === "DELIVERY_FAILED"
      ? couriers[i % couriers.length]
      : null;

    // pilih 1–3 produk (hindari duplikat)
    const chosen: typeof products = [];
    let cursor = (i * 3) % products.length;
    const want = 1 + (i % 3);
    while (chosen.length < want) {
      const p = products[cursor % products.length];
      if (!chosen.some((c) => c.id === p.id)) chosen.push(p);
      cursor += 7;
    }

    const items: { product: typeof products[number]; qty: number; allocations: { batch_id: string; qty: number }[] }[] = [];
    for (let k = 0; k < chosen.length; k++) {
      const product = chosen[k];
      const qty = product.requires_rx ? 1 + (k % 2) : 1 + ((i + k) % 3);
      const available = (batchByProduct.get(product.id) ?? []).filter((b) => b.quantity >= qty);
      if (!available.length) continue;
      const batch = available[0];
      batch.quantity -= qty;
      items.push({ product, qty, allocations: [{ batch_id: batch.id, qty }] });
    }
    if (!items.length) continue;

    const subtotal = items.reduce((sum, it) => sum + it.product.price * it.qty, 0);
    const shipping = subtotal >= 150000 ? 0 : 15000;
    const total = subtotal + shipping;
    const needsRx = items.some((it) => it.product.requires_rx);
    const rxStatus = !needsRx ? "NOT_REQUIRED" : plan.rx ? (plan.status === "AWAITING_REVIEW" && i === 22 ? "PENDING" : "APPROVED") : "REJECTED";

    const inserted = must(
      await db
        .from("orders")
        .insert({
          code,
          customer_id: customer.id,
          courier_id: courier,
          address_snapshot: customer.address,
          subtotal,
          shipping_fee: shipping,
          discount: 0,
          total,
          status: plan.status,
          payment_method: plan.payment,
          payment_status: plan.paymentStatus,
          rx_status: rxStatus,
          received_by: plan.status === "DELIVERED" ? customer.address.recipient : null,
          fail_reason: plan.status === "DELIVERY_FAILED" ? "Rumah kosong, penerima tidak dapat dihubungi" : null,
          cancel_reason: plan.status === "CANCELLED" ? "Dibatalkan customer sebelum diproses" : null,
          created_at: created.toISOString(),
        })
        .select("id,code")
        .single(),
      `order ${code}`
    ) as { id: string; code: string };

    for (const it of items) {
      must(
        await db.from("order_items").insert({
          order_id: inserted.id,
          product_id: it.product.id,
          name_snapshot: it.product.name,
          price_snapshot: it.product.price,
          qty: it.qty,
          allocations: it.allocations,
        }),
        `order item ${code}`
      );
      createdItems++;
      if (plan.status !== "CANCELLED") {
        for (const alloc of it.allocations) {
          const batch = batches.find((b) => b.id === alloc.batch_id);
          if (!batch) continue;
          must(
            await db.from("stock_batches").update({ quantity: batch.quantity }).eq("id", batch.id),
            `stock decrement ${batch.id}`
          );
          must(
            await db.from("stock_movements").insert({
              product_id: it.product.id,
              batch_id: batch.id,
              type: "SALE",
              qty_change: -alloc.qty,
              ref_type: "ORDER",
              ref_id: inserted.id,
              note: `Seed ${code}`,
              created_at: created.toISOString(),
            }),
            `sale movement ${code}`
          );
        }
      }
    }

    const timeline = EVENT_ORDER[plan.status] ?? [plan.status];
    for (let e = 0; e < timeline.length; e++) {
      const status = timeline[e];
      const actorRole =
        status === "PENDING_PAYMENT" || status === "AWAITING_REVIEW" ? "CUSTOMER"
        : status === "PICKED_UP" || status === "ON_DELIVERY" || status === "DELIVERED" || status === "DELIVERY_FAILED" ? "KURIR"
        : status === "CANCELLED" ? "CUSTOMER"
        : "PEGAWAI";
      const actorId = actorRole === "CUSTOMER" ? customer.id : actorRole === "KURIR" ? courier : staff;
      must(
        await db.from("order_events").insert({
          order_id: inserted.id,
          status,
          note: EVENT_NOTE[status] ?? status,
          actor_id: actorId,
          actor_role: actorRole,
          created_at: clampPast(new Date(created.getTime() + e * 2_700_000)).toISOString(),
        }),
        `event ${code} ${status}`
      );
    }
    createdOrders++;
  }

  console.log(`  + ${createdOrders} pesanan (${createdItems} item)`);
}

// ---------------------------------------------------------------- opname
async function seedOpname(
  ids: Record<string, string>,
  products: { id: string; name: string; price: number; cost_price: number | null }[],
  batches: Batch[]
) {
  const staff = ids["pegawai@lumen.test"];
  const admin = ids["admin@lumen.test"];
  const today = new Date();
  const usable = batches.filter((b) => b.quantity > 5).slice(0, 12);
  if (usable.length < 6) return;

  // 1) sesi APPLIED (selisih kecil)
  const appliedDate = clampPast(addDays(today, -12));
  const appliedCode = `OPN-${isoDateJakarta(appliedDate).replace(/-/g, "")}-001`;
  const appliedExists = await db.from("opname_sessions").select("id").eq("code", appliedCode).maybeSingle();
  if (!appliedExists.data) {
    const picked = usable.slice(0, 4);
    const session = must(
      await db
        .from("opname_sessions")
        .insert({
          code: appliedCode,
          status: "APPLIED",
          scope: { type: "PRODUCTS", ids: [...new Set(picked.map((b) => b.product_id))] },
          note: "Opname rutin bulanan (data demo)",
          created_by: staff,
          created_at: appliedDate.toISOString(),
          submitted_at: appliedDate.toISOString(),
          approved_at: appliedDate.toISOString(),
          approved_by: admin,
        })
        .select("id")
        .single(),
      "opname applied"
    ) as { id: string };

    let total = 0;
    for (let k = 0; k < picked.length; k++) {
      const batch = picked[k];
      const product = products.find((p) => p.id === batch.product_id);
      const physical = Math.max(0, batch.quantity - (k % 2 === 0 ? 2 : 0));
      const diff = physical - batch.quantity;
      total += Math.abs(diff) * (product?.cost_price ?? product?.price ?? 0);
      must(
        await db.from("opname_items").insert({
          session_id: session.id,
          product_id: batch.product_id,
          batch_id: batch.id,
          system_qty_snapshot: batch.quantity,
          system_qty_at_submit: batch.quantity,
          physical_qty: physical,
          reason: diff !== 0 ? "Barang rusak saat pengecekan" : null,
          note: diff !== 0 ? "Ditemukan kemasan penyok" : null,
          drifted: false,
        }),
        "opname applied item"
      );
      if (diff !== 0) {
        batch.quantity = physical;
        must(await db.from("stock_batches").update({ quantity: physical }).eq("id", batch.id), "opname stock update");
        must(
          await db.from("stock_movements").insert({
            product_id: batch.product_id,
            batch_id: batch.id,
            type: "OPNAME_ADJUST",
            qty_change: diff,
            ref_type: "OPNAME",
            ref_id: session.id,
            note: "Seed opname: Barang rusak saat pengecekan",
            created_at: appliedDate.toISOString(),
          }),
          "opname movement"
        );
      }
    }
    must(await db.from("opname_sessions").update({ total_abs_diff_value: total }).eq("id", session.id), "opname total");
    console.log("  + opname APPLIED");
  }

  // 2) sesi PENDING_APPROVAL (selisih besar)
  const pendingDate = clampPast(addDays(today, -2));
  const pendingCode = `OPN-${isoDateJakarta(pendingDate).replace(/-/g, "")}-001`;
  const pendingExists = await db.from("opname_sessions").select("id").eq("code", pendingCode).maybeSingle();
  if (!pendingExists.data) {
    const expensive = products
      .map((p) => ({ p, batch: usable.find((b) => b.product_id === p.id) }))
      .filter((x) => x.batch && x.p.price >= 25000)
      .slice(0, 3);
    if (expensive.length) {
      const session = must(
        await db
          .from("opname_sessions")
          .insert({
            code: pendingCode,
            status: "PENDING_APPROVAL",
            scope: { type: "PRODUCTS", ids: expensive.map((x) => x.p.id) },
            note: "Spot check produk bernilai tinggi (data demo)",
            created_by: staff,
            created_at: pendingDate.toISOString(),
            submitted_at: pendingDate.toISOString(),
          })
          .select("id")
          .single(),
        "opname pending"
      ) as { id: string };

      let total = 0;
      for (const { p, batch } of expensive) {
        if (!batch) continue;
        const physical = Math.max(0, batch.quantity - 6);
        const diff = physical - batch.quantity;
        total += Math.abs(diff) * (p.cost_price ?? p.price);
        must(
          await db.from("opname_items").insert({
            session_id: session.id,
            product_id: p.id,
            batch_id: batch.id,
            system_qty_snapshot: batch.quantity,
            system_qty_at_submit: batch.quantity,
            physical_qty: physical,
            reason: "Selisih hitung fisik",
            note: "Perlu verifikasi admin",
            drifted: false,
          }),
          "opname pending item"
        );
      }
      must(await db.from("opname_sessions").update({ total_abs_diff_value: total }).eq("id", session.id), "opname pending total");
      console.log("  + opname PENDING_APPROVAL");
    }
  }
}

// ---------------------------------------------------------------- notifikasi & audit
async function seedExtras(ids: Record<string, string>) {
  const customer = ids["customer@lumen.test"];
  const { count } = await db.from("notifications").select("*", { count: "exact", head: true }).eq("user_id", customer);
  if (!count) {
    must(
      await db.from("notifications").insert([
        { user_id: customer, title: "Selamat datang di Apotik Lumen", body: "Katalog obat, resep, dan pengiriman dalam satu tempat. Ini adalah data demo.", link: "/produk" },
        { user_id: customer, title: "Promo ongkir", body: "Gratis ongkir untuk belanja minimal Rp 150.000.", link: "/produk" },
      ]),
      "notifications"
    );
  }

  const { count: auditCount } = await db.from("audit_logs").select("*", { count: "exact", head: true });
  if (!auditCount) {
    must(
      await db.from("audit_logs").insert([
        { actor_id: ids["admin@lumen.test"], actor_role: "ADMIN", action: "SETTINGS_UPDATE", entity: "settings", meta: { note: "Seed demo" } },
        { actor_id: ids["pegawai@lumen.test"], actor_role: "PEGAWAI", action: "STOCK_INBOUND", entity: "stock_batches", meta: { note: "Seed demo" } },
      ]),
      "audit"
    );
  }
}

// ---------------------------------------------------------------- main
async function main() {
  console.log(`Seed Apotik Lumen → ${url}`);
  console.log("1/7 Akun demo");
  const ids = await seedAccounts();
  console.log("2/7 Kategori");
  const categories = await seedCategories();
  console.log("3/7 Produk");
  const products = await seedProducts(categories);
  console.log("4/7 Batch stok");
  const batches = await seedBatches(products);
  console.log("5/7 Foto placeholder");
  await seedImages(products);
  console.log("6/7 Alamat, zona, pesanan");
  const addresses = await seedAddresses(ids);
  await seedZones();
  await seedOrders(ids, addresses, products, batches);
  console.log("7/7 Opname, notifikasi, audit");
  await seedOpname(ids, products, batches);
  await seedExtras(ids);

  console.log("\nSelesai. Akun demo (password sama untuk semua):");
  for (const a of ACCOUNTS) console.log(`  ${a.role.padEnd(8)} ${a.email}`);
  console.log(`  password: ${PASSWORD}`);
}

main().catch((err) => {
  console.error("\nSeed gagal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
