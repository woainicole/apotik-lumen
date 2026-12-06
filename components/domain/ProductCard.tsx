import Link from "next/link";
import { Badge } from "@/components/ui/primitives";
import { formatRupiah } from "@/lib/money";
import { imageUrl, primaryImage, type CatalogProduct } from "@/lib/queries";
import { AddToCart } from "@/components/domain/AddToCart";
import { ProductPlaceholder } from "@/components/domain/ProductPlaceholder";
import { cn } from "@/lib/cn";

const tones = ["red", "yellow", "blue", "cream"] as const;

export function ProductCard({
  product,
  stock,
  index = 0,
  isLoggedIn,
}: {
  product: CatalogProduct;
  stock: number;
  index?: number;
  isLoggedIn: boolean;
}) {
  const img = primaryImage(product);
  const tone = tones[index % tones.length];
  const href = `/produk/${product.slug}`;

  return (
    <article className="group flex flex-col">
      <div
        className={cn(
          "tile-solid relative aspect-[4/3] overflow-hidden",
          tone === "red" && "bg-brand-red",
          tone === "yellow" && "bg-brand-yellow",
          tone === "blue" && "bg-brand-blue",
          tone === "cream" && "bg-card-cream shadow-[inset_0_0_0_1px_#e9e6df]"
        )}
      >
        <Link href={href} aria-label={product.name} className="block h-full w-full">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl(img)!}
              alt={product.name}
              className="h-full w-full object-contain p-6 transition duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <ProductPlaceholder name={product.name} className="p-4" />
          )}
        </Link>
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {product.requires_rx && <Badge tone="dark">Perlu Resep</Badge>}
          {stock === 0 && <Badge tone="danger">Stok Habis</Badge>}
        </div>
        {stock > 0 && (
          <div className="absolute bottom-3 right-3">
            <AddToCart productId={product.id} productName={product.name} stock={stock} isLoggedIn={isLoggedIn} compact />
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <div className="label-xs">{product.categories?.name ?? "Produk"}</div>
        <h3 className="mt-1 font-display text-[15px] font-black uppercase leading-tight tracking-tight">
          <Link href={href} className="hover:underline">
            {product.name}
          </Link>
        </h3>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-[15px] font-bold tabular-nums">{formatRupiah(product.price)}</span>
          <span className="text-[11px] text-nav-muted">/ {product.unit}</span>
        </div>
      </div>
    </article>
  );
}
