export default function KurirLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat tugas kurir">
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-tile bg-black/[0.06]" />
        ))}
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-tile bg-black/[0.06]" />
      ))}
    </div>
  );
}
