import Link from "next/link";
import { brand } from "@/lib/brand";

export const metadata = { title: "Pusat Bantuan" };

type Faq = { q: string; a: React.ReactNode };

const groups: { id: string; title: string; items: Faq[] }[] = [
  {
    id: "belanja",
    title: "Belanja & pembayaran",
    items: [
      {
        q: "Bagaimana cara memesan obat?",
        a: (
          <>
            Cari produk di <Link href="/produk" className="underline">katalog</Link>, tekan tombol tambah ke
            keranjang, lalu buka keranjang dan pilih <strong>Checkout</strong>. Pilih alamat, metode bayar, dan
            tekan <strong>Buat Pesanan</strong>.
          </>
        ),
      },
      {
        q: "Apa saja metode pembayaran yang tersedia?",
        a: "Bayar Demo (simulasi instan), Transfer Manual (unggah bukti, dikonfirmasi pegawai), dan COD (bayar tunai saat paket diterima). Semua transaksi hanya simulasi, tidak ada uang sungguhan.",
      },
      {
        q: "Bagaimana ongkir dihitung?",
        a: "Ongkir mengikuti kecamatan alamat tujuan. Pesanan di atas batas minimum tertentu gratis ongkir. Nilai pastinya tampil di ringkasan checkout sebelum Anda membuat pesanan.",
      },
    ],
  },
  {
    id: "resep",
    title: "Obat keras & resep dokter",
    items: [
      {
        q: "Kenapa saya diminta mengunggah resep?",
        a: "Obat golongan keras (ditandai “Perlu Resep”) hanya boleh dibeli dengan resep dokter. Unggah foto atau PDF resep (JPG, PNG, WEBP, atau PDF, maksimal 3 MB) saat checkout.",
      },
      {
        q: "Resep saya ditolak, apa yang harus dilakukan?",
        a: "Buka halaman pesanan, baca alasan penolakan, lalu tekan Unggah Ulang Resep dengan foto yang lebih jelas. Anda juga bisa membatalkan pesanan; stok akan dikembalikan.",
      },
    ],
  },
  {
    id: "pesanan",
    title: "Pesanan & pengiriman",
    items: [
      {
        q: "Bagaimana melacak pesanan saya?",
        a: (
          <>
            Buka <Link href="/pesanan" className="underline">Pesanan</Link>, pilih pesanan Anda. Linimasa status
            diperbarui otomatis saat kurir atau pegawai mengubah status, tanpa perlu memuat ulang halaman.
          </>
        ),
      },
      {
        q: "Sampai kapan saya bisa membatalkan pesanan?",
        a: "Selama pesanan belum berstatus Dikemas (PACKED). Setelah itu pesanan sudah disiapkan dan tidak bisa dibatalkan sendiri.",
      },
      {
        q: "Pesanan tidak bisa dikirim, apa yang terjadi?",
        a: "Kurir mencatat alasan gagal kirim. Pegawai kemudian mengirim ulang atau membatalkan pesanan, dan Anda mendapat notifikasi di aplikasi.",
      },
    ],
  },
  {
    id: "akun",
    title: "Akun",
    items: [
      {
        q: "Bagaimana cara keluar dari akun?",
        a: "Tekan tombol Keluar di pojok kanan atas. Di ponsel, buka menu (☰) terlebih dahulu.",
      },
      {
        q: "Saya lupa password.",
        a: `Fitur reset password mandiri belum tersedia di versi demo. Hubungi admin lewat ${brand.email} atau telepon ${brand.phone}.`,
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-[900px] px-4 py-10 md:px-6 md:py-14">
      <div className="label-xs mb-1">Bantuan</div>
      <h1 className="display-xl text-[clamp(40px,7vw,64px)]">Pusat Bantuan</h1>
      <p className="mt-3 max-w-xl text-sm text-nav-muted">
        Jawaban cepat untuk pertanyaan yang paling sering muncul. Belum ketemu? Hubungi kami di{" "}
        <a className="underline" href={`tel:${brand.phone.replace(/[^\d+]/g, "")}`}>{brand.phone}</a> atau{" "}
        <a className="underline" href={`mailto:${brand.email}`}>{brand.email}</a>.
      </p>

      <nav aria-label="Topik bantuan" className="mt-6 flex flex-wrap gap-2">
        {groups.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="pill-ghost">
            {g.title}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-10">
        {groups.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="scroll-mt-32">
            <h2 id={`${g.id}-h`} className="display-sm mb-4 text-2xl">{g.title}</h2>
            <div className="space-y-2">
              {g.items.map((it) => (
                <details
                  key={it.q}
                  className="group rounded-2xl bg-white px-5 py-4 shadow-[inset_0_0_0_1px_var(--nav-line)]"
                >
                  <summary className="cursor-pointer list-none text-[15px] font-semibold marker:content-none">
                    <span className="flex items-center justify-between gap-4">
                      {it.q}
                      <span aria-hidden className="text-lg transition group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <div className="mt-3 text-sm leading-relaxed text-nav-muted">{it.a}</div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section id="tentang" className="mt-12 scroll-mt-32 rounded-tile bg-brand-yellow p-5 text-sm">
        <div className="label-xs mb-1 text-ink">Tentang</div>
        <p>{brand.disclaimer}</p>
      </section>
    </div>
  );
}
