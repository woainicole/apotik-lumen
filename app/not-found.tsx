import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <div className="label-xs mb-2">404</div>
      <h1 className="display-xl text-4xl md:text-5xl">Halaman tidak ditemukan</h1>
      <p className="mt-4 text-sm text-nav-muted">
        Tautan yang Anda buka tidak tersedia atau sudah dipindahkan.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className="pill-btn">Ke Beranda</Link>
        <Link href="/produk" className="pill-ghost">Lihat Katalog</Link>
      </div>
    </main>
  );
}
