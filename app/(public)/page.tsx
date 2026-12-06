import Link from "next/link";
import { getCategories, getStockMap, getCatalog } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { HeroMarquee, type HeroTile } from "@/components/domain/HeroMarquee";
import { ProductCard } from "@/components/domain/ProductCard";
import { SectionTitle } from "@/components/ui/primitives";
import { brand } from "@/lib/brand";

export const dynamic = "force-dynamic";

const categoryTone = ["red", "yellow", "blue", "cream", "dark"] as const;

export default async function LandingPage() {
  const { user } = await getSession();

  let categories: { id: string; name: string; slug: string }[] = [];
  let featured: Awaited<ReturnType<typeof getCatalog>>["items"] = [];
  let stock: Record<string, number> = {};

  try {
    const [cats, catalog] = await Promise.all([
      getCategories(),
      getCatalog({ sort: "populer", page: 1 }),
    ]);
    categories = cats;
    featured = catalog.items;
    stock = await getStockMap(featured.map((p) => p.id));
  } catch {
    // DB belum siap — landing tetap tampil dengan placeholder.
  }

  const heroProducts = featured.slice(0, 9);
  const heroTiles: HeroTile[] =
    heroProducts.length > 0
      ? heroProducts.map((p, i) => ({
          label: p.name,
          tone: (["yellow", "blue", "red", "cream", "dark"] as const)[i % 5],
          href: `/produk/${p.slug}`,
          meta: p.categories?.name ?? "Produk",
        }))
      : [
          { label: "Vitamin C", tone: "yellow", href: "/produk" },
          { label: "Paracetamol", tone: "blue", href: "/produk" },
          { label: "Obat Resep", tone: "red", href: "/produk?golongan=KERAS" },
          { label: "Alat Kesehatan", tone: "cream", href: "/produk" },
          { label: "Perawatan Ibu & Anak", tone: "dark", href: "/produk" },
          { label: "Batuk & Flu", tone: "yellow", href: "/produk" },
        ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 md:px-10">
      <section className="grid items-start gap-8 pb-10 pt-6 md:grid-cols-[minmax(0,480px)_1fr] md:gap-10 md:pt-10 lg:pl-[46px]">
        <div className="hero-copy relative z-10">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-nav-rule bg-white px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]">
            <span className="h-2 w-2 rounded-full bg-ok" aria-hidden />
            Apotik online · demo akademik
          </div>
          <h1 className="display-xl text-[clamp(52px,11vw,80px)] md:leading-[75px]">
            <span className="hero-line"><span>Obat Tepat</span></span>
            <span className="hero-line"><span>Sampai</span></span>
            <span className="hero-line"><span>Tepat</span></span>
            <span className="hero-line"><span>Waktu</span></span>
          </h1>
          <p className="mt-5 max-w-[430px] text-[17px] leading-[1.6] text-ink/80 md:text-[18px] md:leading-[26.6px]">
            Belanja kebutuhan apotik, unggah resep dokter, dan ikuti perjalanan pesanan Anda
            <strong> secara realtime</strong> — dari rak apotik sampai depan pintu.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link href="/produk" className="pill-btn px-7 py-3.5 text-[15px]">
              Belanja Sekarang
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15" aria-hidden>↗</span>
            </Link>
            <Link href="/produk?golongan=KERAS" className="text-sm font-semibold underline decoration-2 underline-offset-4 hover:opacity-70">
              Unggah Resep
            </Link>
          </div>
          <dl className="mt-9 grid max-w-[430px] grid-cols-3 gap-3">
            {[
              { k: "8 kategori", v: "obat & alat" },
              { k: "≤ 60 dtk", v: "verifikasi resep" },
              { k: "Realtime", v: "lacak kurir" },
            ].map((s) => (
              <div key={s.k} className="rounded-2xl border border-nav-line bg-white/70 px-3 py-2.5">
                <dt className="font-display text-sm font-black uppercase leading-none">{s.k}</dt>
                <dd className="mt-1 text-[11px] text-nav-muted">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative -mx-4 md:mx-0">
          <HeroMarquee tiles={heroTiles} />
        </div>
      </section>

      <section aria-labelledby="kategori-title" className="py-8">
        <SectionTitle
          eyebrow="Jelajahi"
          title="Kategori"
          action={<Link href="/produk" className="pill-ghost">Semua produk →</Link>}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.length > 0
            ? categories.map((c, i) => (
                <Link
                  key={c.id}
                  href={`/produk?kategori=${c.slug}`}
                  className={`tile-solid flex min-h-[104px] flex-col justify-between p-4 ${
                    categoryTone[i % categoryTone.length] === "red"
                      ? "bg-brand-red"
                      : categoryTone[i % categoryTone.length] === "yellow"
                      ? "bg-brand-yellow"
                      : categoryTone[i % categoryTone.length] === "blue"
                      ? "bg-brand-blue"
                      : categoryTone[i % categoryTone.length] === "dark"
                      ? "tile-dark bg-card-dark text-white"
                      : "bg-card-cream"
                  }`}
                >
                  <span className="text-[10px] uppercase tracking-[0.14em] opacity-60">Kategori</span>
                  <span className="display-sm text-lg leading-none">{c.name}</span>
                </Link>
              ))
            : Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="tile-solid flex min-h-[104px] items-end bg-card-cream p-4 text-sm text-nav-muted">
                  Kategori {i + 1}
                </div>
              ))}
        </div>
      </section>

      <section aria-labelledby="populer-title" className="py-8">
        <SectionTitle
          eyebrow="Paling dicari 30 hari"
          title="Terpopuler"
          action={<Link href="/produk?sort=populer" className="pill-ghost">Lihat semua →</Link>}
        />
        {featured.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {featured.slice(0, 8).map((p, i) => (
              <ProductCard key={p.id} product={p} stock={stock[p.id] ?? 0} index={i} isLoggedIn={!!user} />
            ))}
          </div>
        ) : (
          <div className="rounded-tile border border-dashed border-nav-rule p-10 text-center text-sm text-nav-muted">
            Katalog belum tersedia. Jalankan seed data terlebih dahulu.
          </div>
        )}
      </section>

      <section id="cara-kerja" aria-labelledby="cara-title" className="py-10">
        <SectionTitle eyebrow="Alur belanja" title="Cara kerja" />
        <div className="grid gap-3 md:grid-cols-4">
          {[
            { n: "01", t: "Pilih obat", d: "Cari berdasarkan nama, kategori, atau golongan obat." },
            { n: "02", t: "Unggah resep", d: "Obat keras wajib resep; apoteker memverifikasi sebelum diproses." },
            { n: "03", t: "Bayar & packing", d: "Bayar demo, transfer manual, atau COD. Pesanan disiapkan pegawai." },
            { n: "04", t: "Lacak realtime", d: "Kurir memperbarui status; timeline Anda berubah otomatis." },
          ].map((s, i) => (
            <div
              key={s.n}
              className={`tile-solid flex min-h-[180px] flex-col justify-between p-5 ${
                i === 0 ? "bg-brand-yellow" : i === 1 ? "bg-brand-blue" : i === 2 ? "bg-brand-red" : "tile-dark bg-card-dark text-white"
              }`}
            >
              <span className="font-display text-3xl font-black">{s.n}</span>
              <div>
                <div className="display-sm text-lg">{s.t}</div>
                <p className={`mt-1 text-xs leading-relaxed ${i === 3 ? "text-white/65" : "text-ink/70"}`}>{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="my-8 overflow-hidden rounded-tile bg-card-dark p-8 text-white md:p-12">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="label-xs text-white/50">Demo akun</div>
            <h2 className="display-sm mt-2 max-w-xl text-2xl md:text-4xl">
              Satu pesanan, empat peran. Lihat alurnya bekerja.
            </h2>
            <p className="mt-3 max-w-xl text-sm text-white/60">
              Customer, pegawai, kurir, dan admin saling terhubung dalam satu state machine pesanan.
            </p>
          </div>
          <div className="flex flex-col gap-2 text-sm">
            <span className="rounded-full bg-white/10 px-4 py-2">customer@lumen.test</span>
            <span className="rounded-full bg-white/10 px-4 py-2">pegawai@lumen.test</span>
            <span className="rounded-full bg-white/10 px-4 py-2">kurir@lumen.test</span>
            <span className="rounded-full bg-white/10 px-4 py-2">admin@lumen.test</span>
            <span className="text-xs text-white/40">Password: Demo1234!</span>
          </div>
        </div>
      </section>

      <p className="pb-4 pt-2 text-center text-xs text-nav-muted">{brand.disclaimer}</p>
    </div>
  );
}
