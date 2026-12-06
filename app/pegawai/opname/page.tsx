import Link from "next/link";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { OpnameWizard } from "@/components/staff/OpnameWizard";
import { OpnameApprovalActions } from "@/components/staff/OpnameApprovalActions";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Stock Opname" };

const STATUSES = ["", "DRAFT", "PENDING_APPROVAL", "APPLIED", "REJECTED"];
const statusLabel: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Menunggu approval",
  APPLIED: "Diterapkan",
  REJECTED: "Ditolak",
};
const statusTone: Record<string, "neutral" | "warn" | "ok" | "danger"> = {
  DRAFT: "neutral",
  PENDING_APPROVAL: "warn",
  APPLIED: "ok",
  REJECTED: "danger",
};

export default async function OpnamePage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const { profile } = await getSession();
  const supabase = await createClient();

  let query = supabase
    .from("opname_sessions")
    .select("id,code,status,note,total_abs_diff_value,created_at,submitted_at,approved_at,reject_reason,creator:profiles!opname_sessions_created_by_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (sp.status) query = query.eq("status", sp.status);

  const [{ data: sessions }, { data: categories }, { data: products }] = await Promise.all([
    query,
    supabase.from("categories").select("id,name").order("name"),
    supabase.from("products").select("id,name,sku").eq("is_active", true).order("name"),
  ]);

  const rows = (sessions ?? []) as unknown as {
    id: string;
    code: string;
    status: string;
    note: string | null;
    total_abs_diff_value: number | null;
    created_at: string;
    submitted_at: string | null;
    approved_at: string | null;
    reject_reason: string | null;
    creator: { full_name: string } | null;
  }[];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="label-xs mb-1">Persediaan</div>
            <h2 className="display-sm text-2xl">Sesi opname</h2>
          </div>
          <nav className="flex flex-wrap gap-1.5" aria-label="Filter status opname">
            {STATUSES.map((s) => (
              <Link
                key={s || "all"}
                href={s ? `/pegawai/opname?status=${s}` : "/pegawai/opname"}
                className={cn(
                  "rounded-full border border-nav-rule px-3 py-1.5 text-xs font-semibold",
                  (sp.status ?? "") === s ? "bg-ink text-white" : "bg-white"
                )}
              >
                {s ? statusLabel[s] : "Semua"}
              </Link>
            ))}
          </nav>
        </div>

        {rows.length === 0 ? (
          <EmptyState title="Belum ada sesi opname" description="Buat sesi pertama untuk menghitung stok fisik." />
        ) : (
          <div className="space-y-3">
            {rows.map((s) => (
              <article key={s.id} className="rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/pegawai/opname/${s.id}`} className="font-mono text-sm font-semibold underline underline-offset-2">
                        {s.code}
                      </Link>
                      <Badge tone={statusTone[s.status] ?? "neutral"}>{statusLabel[s.status] ?? s.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-nav-muted">
                      Dibuat {formatDateTime(s.created_at)} oleh {s.creator?.full_name ?? "—"}
                    </p>
                    {s.note && <p className="mt-1 text-sm">{s.note}</p>}
                    {s.total_abs_diff_value !== null && (
                      <p className="mt-1 text-xs text-nav-muted">
                        Total |selisih|: <strong>{formatRupiah(s.total_abs_diff_value)}</strong>
                      </p>
                    )}
                    {s.reject_reason && <p className="mt-1 text-xs text-danger">Ditolak: {s.reject_reason}</p>}
                  </div>
                  <Link href={`/pegawai/opname/${s.id}`} className="pill-ghost">
                    {s.status === "DRAFT" ? "Lanjutkan" : "Lihat"}
                  </Link>
                </div>
                {profile?.role === "ADMIN" && s.status === "PENDING_APPROVAL" && (
                  <div className="mt-3 border-t border-nav-line pt-3">
                    <OpnameApprovalActions sessionId={s.id} />
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      <aside className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)] lg:sticky lg:top-6">
        <h2 className="display-sm mb-1 text-lg">Buat sesi baru</h2>
        <p className="mb-4 text-xs text-nav-muted">
          Snapshot stok diambil saat sesi dibuat. Selisih di atas ambang approval akan dikirim ke admin.
        </p>
        <OpnameWizard categories={(categories ?? []) as never} products={(products ?? []) as never} />
      </aside>
    </div>
  );
}
