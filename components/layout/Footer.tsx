import Link from "next/link";
import { brand } from "@/lib/brand";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-nav-line bg-white">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="logo-type text-xl">{brand.name}</div>
          <p className="mt-3 max-w-xs text-sm text-nav-muted">{brand.tagline}</p>
          <p className="mt-4 text-sm text-nav-muted">
            {brand.address}
            <br />
            {brand.phone}
          </p>
        </div>
        <div>
          <div className="label-xs mb-3">Belanja</div>
          <ul className="space-y-2 text-sm">
            <li><Link href="/produk" className="hover:underline">Semua produk</Link></li>
            <li><Link href="/produk?golongan=KERAS" className="hover:underline">Obat resep</Link></li>
            <li><Link href="/keranjang" className="hover:underline">Keranjang</Link></li>
            <li><Link href="/pesanan" className="hover:underline">Lacak pesanan</Link></li>
          </ul>
        </div>
        <div>
          <div className="label-xs mb-3">Bantuan</div>
          <ul className="space-y-2 text-sm">
            <li><Link href="/bantuan" className="hover:underline">Pusat bantuan (FAQ)</Link></li>
            <li><Link href="/#cara-kerja" className="hover:underline">Cara kerja</Link></li>
            <li><Link href="/login" className="hover:underline">Masuk</Link></li>
            <li><Link href="/register" className="hover:underline">Daftar</Link></li>
            <li><span className="text-nav-muted">Senin–Minggu, 08.00–22.00</span></li>
          </ul>
        </div>
        <div>
          <div className="label-xs mb-3">Demo akademik</div>
          <p className="text-sm text-nav-muted">{brand.disclaimer}</p>
        </div>
      </div>
      <div className="border-t border-nav-line py-4 text-center text-xs text-nav-muted">
        © {new Date().getFullYear()} {brand.name}. {brand.disclaimer}
      </div>
    </footer>
  );
}
