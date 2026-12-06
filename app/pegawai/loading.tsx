export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat dashboard">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-tile bg-black/[0.06]" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-tile bg-black/[0.06]" />
    </div>
  );
}
