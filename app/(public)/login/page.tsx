import { LoginForm } from "@/components/forms/LoginForm";

export const metadata = { title: "Masuk" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; inactive?: string; loggedout?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="mx-auto grid max-w-[1080px] gap-10 px-6 py-14 md:grid-cols-2 md:py-20">
      <div>
        <div className="label-xs mb-2">Masuk</div>
        <h1 className="display-xl text-[clamp(44px,8vw,68px)]">
          Selamat<br />datang<br />kembali.
        </h1>
        <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-nav-muted">
          Masuk untuk melanjutkan belanja, memantau pesanan, atau mengelola operasional apotik
          sesuai peran Anda.
        </p>
        <div className="mt-8 rounded-tile bg-brand-yellow p-5 text-sm">
          <div className="font-semibold uppercase tracking-wide text-xs">Akun demo</div>
          <ul className="mt-2 space-y-1 text-[13px]">
            <li>customer@lumen.test</li>
            <li>pegawai@lumen.test</li>
            <li>kurir@lumen.test</li>
            <li>admin@lumen.test</li>
            <li className="pt-1 font-semibold">Password: Demo1234!</li>
          </ul>
        </div>
      </div>
      <div className="card-panel self-start p-6 md:p-8">
        {sp.loggedout === "1" && (
          <div role="status" className="mb-4 rounded-2xl bg-[#dff3e8] px-4 py-3 text-sm text-[#1d6b46]">
            Anda sudah keluar. Sampai jumpa lagi!
          </div>
        )}
        {sp.inactive === "1" && (
          <div role="alert" className="mb-4 rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">
            Akun Anda dinonaktifkan. Hubungi admin apotik.
          </div>
        )}
        <h2 className="display-sm mb-5 text-2xl">Masuk ke akun</h2>
        <LoginForm next={sp.next} />
      </div>
    </div>
  );
}
