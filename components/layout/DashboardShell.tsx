"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { logoutAction } from "@/lib/actions/auth";
import { Toaster } from "@/components/ui/Toaster";

const navByRole: Record<string, { href: string; label: string }[]> = {
  PEGAWAI: [
    { href: "/pegawai", label: "Dashboard" },
    { href: "/pegawai/pesanan", label: "Pesanan" },
    { href: "/pegawai/resep", label: "Resep" },
    { href: "/pegawai/stok", label: "Stok" },
    { href: "/pegawai/produk", label: "Produk" },
    { href: "/pegawai/opname", label: "Opname" },
    { href: "/pegawai/laporan", label: "Laporan" },
  ],
  ADMIN: [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/pesanan", label: "Pesanan" },
    { href: "/admin/resep", label: "Resep" },
    { href: "/admin/stok", label: "Stok" },
    { href: "/admin/produk", label: "Produk" },
    { href: "/admin/opname", label: "Opname" },
    { href: "/admin/laporan", label: "Laporan" },
    { href: "/admin/pengguna", label: "Pengguna" },
    { href: "/admin/master", label: "Master" },
    { href: "/admin/pengaturan", label: "Pengaturan" },
    { href: "/admin/audit", label: "Audit" },
  ],
  KURIR: [
    { href: "/kurir", label: "Tugas Saya" },
  ],
};

export function DashboardShell({
  role,
  name,
  title,
  children,
}: {
  role: "PEGAWAI" | "ADMIN" | "KURIR";
  name: string;
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const nav = navByRole[role] ?? [];
  const isActive = (href: string) =>
    pathname === href || (href !== "/pegawai" && href !== "/admin" && href !== "/kurir" && pathname.startsWith(href + "/"));

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1440px] gap-0 px-3 pb-10 pt-3 md:px-6">
      <aside className="no-print sticky top-3 hidden h-[calc(100vh-24px)] w-60 shrink-0 flex-col rounded-tile bg-card-dark p-5 text-white md:flex">
        <Link href="/" className="logo-type text-lg">
          APOTIK LUMEN
        </Link>
        <div className="mt-1 text-[11px] uppercase tracking-widest text-white/50">
          {role === "ADMIN" ? "Panel Admin" : role === "KURIR" ? "Panel Kurir" : "Panel Pegawai"}
        </div>

        <nav aria-label="Navigasi dashboard" className="mt-6 flex flex-1 flex-col gap-1">
          {nav.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-4 py-2.5 text-sm font-medium transition",
                  active ? "bg-brand-yellow text-ink" : "text-white/75 hover:bg-white/10 hover:text-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="truncate text-sm font-semibold">{name}</div>
          <div className="text-[11px] uppercase tracking-widest text-white/40">{role}</div>
          <form action={logoutAction} className="mt-3">
            <button className="w-full rounded-full border border-white/20 py-2 text-xs font-semibold text-white/80 hover:bg-white/10">
              Keluar
            </button>
          </form>
        </div>
      </aside>

      <main id="konten" tabIndex={-1} className="min-w-0 flex-1 md:pl-6">
        <div className="no-print mb-5 flex items-center justify-between gap-3 md:hidden">
          <Link href="/" className="logo-type text-base">APOTIK LUMEN</Link>
          <form action={logoutAction}>
            <button className="pill-ghost">Keluar</button>
          </form>
        </div>

        <div className="no-print mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="label-xs mb-1">{role === "KURIR" ? "Kurir" : role === "ADMIN" ? "Admin" : "Pegawai"}</div>
            <h1 className="display-sm text-2xl md:text-3xl">{title}</h1>
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <Link href="/notifikasi" className="pill-ghost">Notifikasi</Link>
          </div>
        </div>

        <nav className="no-print scroll-x -mx-3 mb-5 flex gap-2 px-3 md:hidden" aria-label="Tab dashboard">
          {nav.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-full border border-nav-rule px-4 py-2 text-sm font-medium",
                  active ? "bg-ink text-white" : "bg-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {children}
      </main>
      <Toaster />
    </div>
  );
}
