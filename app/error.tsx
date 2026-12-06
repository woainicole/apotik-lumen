"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Detail teknis hanya untuk developer (konsol), bukan untuk pengguna.
    console.error(error);
  }, [error]);

  return (
    <main
      id="konten"
      className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center"
    >
      <div className="label-xs mb-2 text-danger">Terjadi kesalahan</div>
      <h1 className="display-sm text-3xl">Halaman ini belum bisa dimuat</h1>
      <p role="alert" className="mt-3 text-sm text-nav-muted">
        Ada masalah di sisi kami, bukan kesalahan Anda. Coba muat ulang halaman. Jika masih terjadi,
        kembali ke beranda atau hubungi kami di pusat bantuan.
      </p>
      {error.digest && (
        <p className="mt-2 text-xs text-nav-muted">
          Kode rujukan untuk admin: <span className="font-mono">{error.digest}</span>
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="pill-btn">Muat ulang halaman</button>
        <Link href="/" className="pill-ghost">Ke Beranda</Link>
        <Link href="/bantuan" className="pill-ghost">Pusat Bantuan</Link>
      </div>
    </main>
  );
}
