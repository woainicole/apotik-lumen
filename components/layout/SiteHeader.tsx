import Link from "next/link";
import { brand } from "@/lib/brand";
import { roleHome, roleLabel, type UserRole } from "@/lib/roles";
import { HeaderClient } from "./HeaderClient";

export function SiteHeader({
  profile,
  cartCount,
  unread,
}: {
  profile: { full_name: string; role: UserRole } | null;
  cartCount: number;
  unread: number;
}) {
  const links = profile
    ? profile.role === "CUSTOMER"
      ? [
          { href: "/produk", label: "Produk" },
          { href: "/pesanan", label: "Pesanan" },
          { href: "/alamat", label: "Alamat" },
          { href: "/profil", label: "Profil" },
        ]
      : [{ href: roleHome[profile.role], label: `Dashboard ${roleLabel[profile.role]}` }]
    : [
        { href: "/produk", label: "Produk" },
        { href: "/#cara-kerja", label: "Cara Kerja" },
      ];

  const accountHref = profile
    ? profile.role === "CUSTOMER"
      ? "/profil"
      : roleHome[profile.role]
    : "/login";
  const logoHref = profile && profile.role !== "CUSTOMER" ? roleHome[profile.role] : "/";

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 md:px-6">
      <div className="mx-auto max-w-[1440px] overflow-hidden rounded-b-[22px] bg-nav-bg shadow-[0_0_0_1px_var(--nav-line),0_16px_36px_-24px_rgba(15,15,14,.30)]">
        <div className="hidden h-10 items-center justify-between border-b border-nav-line px-6 text-xs text-nav-muted md:flex">
          <div className="flex items-center gap-4">
            <span>Telepon toko: {brand.phone}</span>
            <span className="h-3 w-px bg-nav-rule" aria-hidden />
            <span>{brand.tagline}</span>
          </div>
          <nav aria-label="Tautan berguna" className="flex items-center gap-4">
            {brand.socials.map((s) => (
              <Link key={s.label} href={s.href} className="hover:text-ink">
                {s.label}
              </Link>
            ))}
            {profile ? (
              <Link href={accountHref} className="font-semibold text-ink hover:underline">
                {profile.full_name}
              </Link>
            ) : (
              <Link href="/login" className="font-semibold text-ink hover:underline">
                Masuk
              </Link>
            )}
          </nav>
        </div>
        <HeaderClient
          links={links}
          profile={profile}
          cartCount={cartCount}
          unread={unread}
          logoHref={logoHref}
          accountHref={accountHref}
        />
      </div>
    </header>
  );
}
