export default function Loading() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-10 md:px-6" aria-busy="true" aria-label="Memuat">
      <div className="h-8 w-56 animate-pulse rounded-full bg-black/10" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-tile bg-black/[0.06]" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-tile bg-black/[0.06]" />
    </div>
  );
}
