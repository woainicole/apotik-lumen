"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { brand } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { logoutAction } from "@/lib/actions/auth";

function readGuestCartCount(): number {
  try {
    const raw = localStorage.getItem("lumen_cart");
    const items: { qty?: number }[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(items)) return 0;
    return items.reduce((s, it) => s + Math.max(0, Number(it?.qty ?? 0)), 0);
  } catch {
    return 0;
  }
}

export function HeaderClient({
  links,
  profile,
  cartCount,
  unread,
  logoHref,
  accountHref,
}: {
  links: { href: string; label: string }[];
  profile: { full_name: string; role: string } | null;
  cartCount: number;
  unread: number;
  logoHref: string;
  accountHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [guestCount, setGuestCount] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (profile) return;
    const sync = () => setGuestCount(readGuestCartCount());
    sync();
    window.addEventListener("lumen-cart-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("lumen-cart-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, [profile]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (panelRef.current && !panelRef.current.contains(target) && !toggleRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    const t = setTimeout(() => firstRef.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
      clearTimeout(t);
    };
  }, [open]);

  const showCart = !profile || profile.role === "CUSTOMER";
  const displayCartCount = profile ? cartCount : guestCount;

  return (
    <>
      <div className="flex h-[68px] items-center justify-between gap-4 px-4 md:px-6">
        <Link href={logoHref} className="logo-type text-[19px] leading-none md:text-[22px]" aria-label={brand.name}>
          {brand.name}
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm font-medium text-ink/80 hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {showCart && (
            <Link
              href="/keranjang"
              className="relative flex h-10 items-center gap-2 rounded-full border border-nav-rule px-4 text-sm font-semibold hover:bg-black/5"
              aria-label={`Keranjang, ${displayCartCount} item`}
            >
              <span aria-hidden>Keranjang</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] text-white">
                {displayCartCount}
              </span>
            </Link>
          )}
          {profile && (
            <Link
              href="/notifikasi"
              className="relative hidden h-10 w-10 items-center justify-center rounded-full border border-nav-rule text-base hover:bg-black/5 sm:flex"
              aria-label={`Notifikasi, ${unread} belum dibaca`}
            >
              <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-ink">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
          )}
          {profile ? (
            <>
              <Link href={accountHref} className="pill-btn hidden md:inline-flex">
                {profile.role === "CUSTOMER" ? "Profil" : "Dashboard"}
              </Link>
              <form action={logoutAction} className="hidden md:block">
                <button type="submit" className="pill-ghost">
                  Keluar
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="pill-ghost hidden md:inline-flex">
                Masuk
              </Link>
              <Link href="/register" className="pill-btn hidden md:inline-flex">
                Daftar
              </Link>
            </>
          )}
          <button
            ref={toggleRef}
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-nav-rule md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label="Buka menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden>{open ? "✕" : "☰"}</span>
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-menu"
          ref={panelRef}
          className="border-t border-nav-line px-4 pb-5 pt-3 md:hidden"
        >
          <nav aria-label="Navigasi seluler" className="flex flex-col">
            {links.map((l, i) => (
              <Link
                key={l.href}
                href={l.href}
                ref={i === 0 ? firstRef : undefined}
                onClick={() => setOpen(false)}
                className="border-b border-nav-line py-3 text-base font-medium"
              >
                {l.label}
              </Link>
            ))}
            {showCart && (
              <Link href="/keranjang" onClick={() => setOpen(false)} className="border-b border-nav-line py-3 text-base font-medium">
                Keranjang ({displayCartCount})
              </Link>
            )}
            {profile && (
              <Link href="/notifikasi" onClick={() => setOpen(false)} className="border-b border-nav-line py-3 text-base font-medium">
                Notifikasi {unread > 0 ? `(${unread})` : ""}
              </Link>
            )}
            {profile ? (
              <div className="mt-4 flex gap-2">
                <Link href={accountHref} onClick={() => setOpen(false)} className={cn("pill-btn flex-1")}>
                  {profile.role === "CUSTOMER" ? "Profil Saya" : "Dashboard"}
                </Link>
                {/* Jangan tutup panel lewat onClick: form ter-unmount sebelum submit sempat jalan. */}
                <form action={logoutAction} className="flex-1">
                  <button type="submit" className="pill-ghost w-full">
                    Keluar
                  </button>
                </form>
              </div>
            ) : (
              <div className="mt-4 flex gap-2">
                <Link href="/login" onClick={() => setOpen(false)} className="pill-ghost flex-1">
                  Masuk
                </Link>
                <Link href="/register" onClick={() => setOpen(false)} className="pill-btn flex-1">
                  Daftar
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
