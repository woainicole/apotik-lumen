export default function CatalogLoading() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-8 md:px-6 md:py-12" aria-busy="true" aria-label="Memuat katalog">
      <div className="h-10 w-64 animate-pulse rounded-full bg-black/10" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-square animate-pulse rounded-tile bg-black/[0.06]" />
            <div className="h-4 w-3/4 animate-pulse rounded-full bg-black/10" />
            <div className="h-4 w-1/3 animate-pulse rounded-full bg-black/10" />
          </div>
        ))}
      </div>
    </div>
  );
}
