import Link from "next/link";
import { cn } from "@/lib/cn";
import { formatRupiah } from "@/lib/money";

export function Tile({
  children,
  tone = "cream",
  className,
  as: As = "div",
}: {
  children: React.ReactNode;
  tone?: "cream" | "red" | "yellow" | "blue" | "dark" | "plain";
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return (
    <As
      className={cn(
        "tile-solid",
        tone === "cream" && "tile bg-card-cream text-ink",
        tone === "plain" && "bg-white text-ink shadow-[inset_0_0_0_1px_var(--nav-line)]",
        tone === "red" && "bg-brand-red text-ink",
        tone === "yellow" && "bg-brand-yellow text-ink",
        tone === "blue" && "bg-brand-blue text-ink",
        tone === "dark" && "tile-dark bg-card-dark text-white",
        className
      )}
    >
      {children}
    </As>
  );
}

export type BadgeTone = "neutral" | "ok" | "warn" | "danger" | "info" | "dark" | "red";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "badge",
        tone === "neutral" && "bg-black/[0.06] text-ink",
        tone === "ok" && "bg-[#d9f2e5] text-[#146c47]",
        tone === "warn" && "bg-brand-yellow text-ink",
        tone === "danger" && "bg-brand-red text-ink",
        tone === "info" && "bg-brand-blue text-ink",
        tone === "dark" && "bg-ink text-white",
        tone === "red" && "bg-[#fbe0da] text-[#a3311e]",
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  href,
  tone = "plain",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  tone?: "plain" | "yellow" | "blue" | "red" | "dark";
}) {
  const body = (
    <div
      className={cn(
        "tile-solid flex h-full flex-col justify-between gap-4 p-5",
        tone === "plain" && "bg-white shadow-[inset_0_0_0_1px_var(--nav-line)]",
        tone === "yellow" && "bg-brand-yellow",
        tone === "blue" && "bg-brand-blue",
        tone === "red" && "bg-brand-red",
        tone === "dark" && "tile-dark bg-card-dark text-white"
      )}
    >
      <span className={cn("label-xs", tone === "dark" && "text-white/60")}>{label}</span>
      <div>
        <div className="display-sm text-3xl">{value}</div>
        {hint && <div className={cn("mt-1 text-xs", tone === "dark" ? "text-white/60" : "text-nav-muted")}>{hint}</div>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full transition hover:-translate-y-0.5">
      {body}
    </Link>
  ) : (
    body
  );
}

export function SectionTitle({
  eyebrow,
  title,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3", className)}>
      <div>
        {eyebrow && <div className="label-xs mb-1">{eyebrow}</div>}
        <h2 className="display-sm text-2xl md:text-3xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon = "◎",
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-tile border border-dashed border-nav-rule bg-white/50 px-6 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-yellow text-xl">{icon}</div>
      <h3 className="display-sm text-lg">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-nav-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Price({ value, className }: { value: number; className?: string }) {
  return <span className={cn("font-semibold tabular-nums", className)}>{formatRupiah(value)}</span>;
}

export function Progress({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-black/10">
      <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
    </div>
  );
}
