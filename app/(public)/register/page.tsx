import { RegisterForm } from "@/components/forms/RegisterForm";

export const metadata = { title: "Daftar" };

export default function RegisterPage() {
  return (
    <div className="mx-auto grid max-w-[1080px] gap-10 px-6 py-14 md:grid-cols-2 md:py-20">
      <div>
        <div className="label-xs mb-2">Daftar</div>
        <h1 className="display-xl text-[clamp(44px,8vw,68px)]">
          Mulai<br />sehat<br />hari ini.
        </h1>
        <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-nav-muted">
          Pendaftaran publik hanya membuat akun Customer. Akun pegawai, kurir, dan admin dibuat
          oleh admin melalui panel pengguna.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <div className="rounded-tile bg-brand-blue p-4 text-sm">
            <div className="font-semibold">Belanja obat</div>
            <p className="mt-1 text-xs text-ink/70">Katalog lengkap dengan penanda obat keras.</p>
          </div>
          <div className="rounded-tile bg-card-cream p-4 text-sm shadow-[inset_0_0_0_1px_#e9e6df]">
            <div className="font-semibold">Lacak realtime</div>
            <p className="mt-1 text-xs text-nav-muted">Status pengiriman diperbarui kurir.</p>
          </div>
        </div>
      </div>
      <div className="card-panel self-start p-6 md:p-8">
        <h2 className="display-sm mb-5 text-2xl">Buat akun customer</h2>
        <RegisterForm />
      </div>
    </div>
  );
}
