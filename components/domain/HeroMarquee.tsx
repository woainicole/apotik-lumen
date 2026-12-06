"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

export type HeroTile = {
  label: string;
  tone: "red" | "yellow" | "blue" | "cream" | "dark";
  href?: string;
  meta?: string;
};

const toneClass: Record<HeroTile["tone"], string> = {
  red: "bg-brand-red text-ink",
  yellow: "bg-brand-yellow text-ink",
  blue: "bg-brand-blue text-ink",
  cream: "bg-card-cream text-ink shadow-[inset_0_0_0_1px_#e9e6df]",
  dark: "tile-dark bg-card-dark text-white",
};

function Cell({ tile, clone = false }: { tile: HeroTile; clone?: boolean }) {
  const content = (
    <div className={`tile-solid flex h-[178px] w-full flex-col justify-between p-4 ${toneClass[tile.tone]}`}>
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">
        {tile.meta ?? "Apotik Lumen"}
      </span>
      <div>
        <div className="display-sm text-[19px] leading-[0.95]">{tile.label}</div>
        <div className="mt-2 text-[11px] font-medium opacity-60">Lihat produk →</div>
      </div>
    </div>
  );
  return tile.href ? (
    <Link href={tile.href} className="block" aria-hidden={clone || undefined} tabIndex={clone ? -1 : undefined}>
      {content}
    </Link>
  ) : (
    content
  );
}

export function HeroMarquee({ tiles }: { tiles: HeroTile[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fallback = tiles.length ? tiles : [{ label: "Vitamin C", tone: "yellow" as const }];
  const columns = [0, 1, 2].map((ci) => {
    const cells = Array.from({ length: 5 }, (_, i) => fallback[(ci * 5 + i) % fallback.length]);
    return [...cells, ...cells];
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    root.classList.add("hero-intro");
    const t = setTimeout(() => root.classList.add("hero-intro-done"), 4000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div ref={rootRef} className="hero-mosaic relative h-[520px] overflow-hidden md:h-[640px]">
      <div className="grid h-full grid-cols-3 gap-[13px] px-0">
        {columns.map((cells, ci) => (
          <div key={ci} className={ci === 1 ? "hero-col hero-col-reverse" : "hero-col"} style={{ top: ci === 1 ? "-11.5px" : "86px" }}>
            {cells.map((tile, i) => (
              <Cell key={`${ci}-${i}`} tile={tile} clone={i >= 5} />
            ))}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-paper to-transparent" aria-hidden />
    </div>
  );
}
