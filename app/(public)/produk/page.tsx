import Link from "next/link";
import { getCatalog, getCategories, getStockMap } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { ProductCard } from "@/components/domain/ProductCard";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Katalog Produk" };

const GOLONGAN = [
  { value: "", label: "Semua golongan" },
  { value: "BEBAS", label: "Obat Bebas" },
  { value: "BEBAS_TERBATAS", label: "Bebas Terbatas" },
  { value: "KERAS", label: "Keras (Resep)" },
  { value: "NON_OBAT", label: "Non-obat" },
];

const SORTS = [
  { value: "populer", label: "Terpopuler" },
  { value: "terbaru", label: "Terbaru" },
  { value: "harga_asc", label: "Harga terendah" },
  { value: "harga_desc", label: "Harga tertinggi" },
  { value: "nama", label: "Nama A–Z" },
];

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; kategori?: string; golongan?: string; sort?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const { user } = await getSession();
  const page = Number(sp.page ?? "1") || 1;
  const sort = sp.sort ?? "populer";

  const [categories, catalog] = await Promise.all([
    getCategories(),
    getCatalog({ q: sp.q, kategori: sp.kategori, golongan: sp.golongan, sort, page }),
  ]);
  const stock = await getStockMap(catalog.items.map((p) => p.id));

  const activeFilters = [sp.q, sp.kategori, sp.golongan].filter(Boolean).length;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label-xs mb-1">Katalog</div>
          <h1 className="display-xl text-[clamp(40px,7vw,64px)]">Semua Produk</h1>
          <p className="mt-2 text-sm text-nav-muted">
            {catalog.total} produk tersedia. Obat keras ditandai dan wajib resep dokter.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-brand-yellow px-3 py-1.5 font-semibold">Perlu Resep</span>
          <span className="rounded-full bg-brand-red px-3 py-1.5 font-semibold">Stok Habis</span>
        </div>
      </div>

      <form className="mb-6 rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]" method="get">
        <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_auto]">
          <div>
            <label htmlFor="q" className="field-label">Cari produk</label>
            <input id="q" name="q" defaultValue={sp.q ?? ""} className="field" placeholder="Nama atau komposisi, mis. paracetamol" />
          </div>
          <div>
            <label htmlFor="kategori" className="field-label">Kategori</label>
            <select id="kategori" name="kategori" defaultValue={sp.kategori ?? ""} className="field">
              <option value="">Semua kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="golongan" className="field-label">Golongan</label>
            <select id="golongan" name="golongan" defaultValue={sp.golongan ?? ""} className="field">
              {GOLONGAN.map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div>
              <label htmlFor="sort" className="field-label">Urutkan</label>
              <select id="sort" name="sort" defaultValue={sort} className="field">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <button className="pill-btn h-[46px]" type="submit">Terapkan</button>
          </div>
        </div>
        {activeFilters > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-nav-muted">Filter aktif:</span>
            {sp.q && <span className="rounded-full bg-black/5 px-3 py-1">“{sp.q}”</span>}
            {sp.kategori && <span className="rounded-full bg-black/5 px-3 py-1">{categories.find((c) => c.slug === sp.kategori)?.name ?? sp.kategori}</span>}
            {sp.golongan && <span className="rounded-full bg-black/5 px-3 py-1">{GOLONGAN.find((g) => g.value === sp.golongan)?.label}</span>}
            <Link href="/produk" className="underline underline-offset-2">Reset</Link>
          </div>
        )}
      </form>

      {catalog.items.length === 0 ? (
        <EmptyState
          title="Produk tidak ditemukan"
          description="Coba kata kunci lain, atau reset filter untuk melihat semua produk."
          action={<Link href="/produk" className="pill-btn">Lihat semua produk</Link>}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
            {catalog.items.map((p, i) => (
              <ProductCard key={p.id} product={p} stock={stock[p.id] ?? 0} index={i} isLoggedIn={!!user} />
            ))}
          </div>
          <Pagination
            page={catalog.page}
            totalPages={catalog.totalPages}
            basePath="/produk"
            query={{ q: sp.q, kategori: sp.kategori, golongan: sp.golongan, sort }}
          />
        </>
      )}

      <div className={cn("mt-10 rounded-tile p-5 text-sm", "bg-brand-blue")}>
        <strong>Catatan:</strong> obat keras hanya dapat dibeli dengan resep dokter. Unggah foto atau PDF
        resep saat checkout; apoteker akan memverifikasinya sebelum pesanan diproses.
      </div>
    </div>
  );
}
