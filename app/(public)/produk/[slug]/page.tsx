import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getStockMap, imageUrl } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/primitives";
import { ProductPlaceholder } from "@/components/domain/ProductPlaceholder";
import { BuyBox } from "@/components/domain/BuyBox";
import { ProductCard } from "@/components/domain/ProductCard";
import { formatRupiah } from "@/lib/money";

export const dynamic = "force-dynamic";

const drugLabel: Record<string, string> = {
  BEBAS: "Obat Bebas",
  BEBAS_TERBATAS: "Obat Bebas Terbatas",
  KERAS: "Obat Keras — Perlu Resep",
  NON_OBAT: "Non-obat",
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug).catch(() => null);
  if (!product) return { title: "Produk tidak ditemukan" };
  return {
    title: product.name,
    description: (product.description as string)?.slice(0, 150),
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const { user } = await getSession();
  const stockMap = await getStockMap([product.id as string]);
  const stock = stockMap[product.id as string] ?? 0;
  const supabase = await createClient();

  const { data: images } = await supabase
    .from("product_images")
    .select("storage_path,is_primary,sort_order")
    .eq("product_id", product.id);

  const imageList = [...(images ?? [])].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
  );
  const img = imageList[0]?.storage_path ?? null;

  const { data: relatedRows } = await supabase
    .from("products")
    .select("id,sku,name,slug,price,drug_class,requires_rx,unit,category_id,categories(name,slug),product_images(storage_path,is_primary,sort_order)")
    .eq("category_id", product.category_id)
    .eq("is_active", true)
    .neq("id", product.id)
    .limit(4);
  const related = (relatedRows ?? []) as unknown as import("@/lib/queries").CatalogProduct[];
  const relatedStock = await getStockMap(related.map((p) => p.id));

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 md:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-nav-muted">
        <Link href="/" className="hover:underline">Beranda</Link>
        <span className="mx-2">/</span>
        <Link href="/produk" className="hover:underline">Produk</Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{product.name}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-[1.05fr_1fr] md:gap-12">
        <div>
          <div className="tile-solid relative aspect-square overflow-hidden bg-card-cream shadow-[inset_0_0_0_1px_#e9e6df]">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl(img)!} alt={product.name} className="h-full w-full object-contain p-10" />
            ) : (
              <ProductPlaceholder name={product.name} className="p-8" />
            )}
            <div className="absolute left-4 top-4 flex flex-col gap-2">
              {product.requires_rx && <Badge tone="dark">Perlu Resep</Badge>}
              {stock === 0 && <Badge tone="danger">Stok Habis</Badge>}
            </div>
          </div>
          {imageList.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {imageList.slice(0, 5).map((im) => (
                <div key={im.storage_path} className="tile overflow-hidden bg-card-cream">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(im.storage_path)!} alt={`${product.name} foto`} className="aspect-square w-full object-contain p-2" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="label-xs">{product.category_id ? "Katalog apotik" : "Produk"}</div>
          <h1 className="display-xl mt-1 text-[clamp(34px,6vw,54px)]">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone={product.drug_class === "KERAS" ? "dark" : product.drug_class === "NON_OBAT" ? "info" : "neutral"}>
              {drugLabel[product.drug_class as string] ?? product.drug_class}
            </Badge>
            <Badge tone="neutral">SKU {product.sku}</Badge>
            <span className="text-xs text-nav-muted">per {product.unit}</span>
          </div>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="display-sm text-3xl">{formatRupiah(product.price as number)}</span>
            {product.cost_price ? (
              <span className="text-sm text-nav-muted line-through">{formatRupiah(product.cost_price as number)}</span>
            ) : null}
          </div>

          <p className="mt-5 text-[15px] leading-relaxed text-ink/80">{product.description}</p>

          {product.requires_rx && (
            <div className="mt-5 rounded-tile bg-brand-yellow p-4 text-sm">
              <strong>Wajib resep dokter.</strong> Unggah foto atau PDF resep saat checkout. Pesanan
              tidak akan diproses sebelum resep disetujui apoteker.
            </div>
          )}

          <BuyBox
            productId={product.id as string}
            productName={product.name as string}
            price={product.price as number}
            stock={stock}
            isLoggedIn={!!user}
          />

          <dl className="mt-8 divide-y divide-nav-line border-y border-nav-line text-sm">
            {[
              ["Komposisi", product.composition],
              ["Aturan pakai", product.dosage],
              ["Peringatan", product.warning],
              ["Produsen", product.manufacturer],
            ].map(([label, value]) =>
              value ? (
                <div key={label as string} className="grid grid-cols-[120px_1fr] gap-3 py-3">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-nav-muted">{label}</dt>
                  <dd className="text-ink/80">{value as string}</dd>
                </div>
              ) : null
            )}
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="display-sm mb-5 text-2xl">Produk terkait</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
            {related.map((p, i) => (
              <ProductCard key={p.id} product={p} stock={relatedStock[p.id] ?? 0} index={i} isLoggedIn={!!user} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
