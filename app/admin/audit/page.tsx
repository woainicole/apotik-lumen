import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit Log" };

const ACTIONS = [
  "",
  "ORDER_CREATE",
  "ORDER_TRANSITION",
  "ORDER_AUTO_CANCEL",
  "PRESCRIPTION_REVIEW",
  "STOCK_INBOUND",
  "STOCK_ADJUST",
  "OPNAME_CREATE",
  "OPNAME_APPLIED",
  "OPNAME_APPROVE",
  "OPNAME_REJECT",
  "ADMIN_SET_ROLE",
  "ADMIN_SET_ACTIVE",
  "ADMIN_CREATE_STAFF",
  "ADMIN_RESET_PASSWORD",
  "SETTINGS_UPDATE",
  "CATEGORY_CREATE",
  "ZONE_UPSERT",
  "REPORT_EXPORT",
];

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("audit_logs")
    .select("id,actor_id,actor_role,action,entity,entity_id,meta,created_at,actor:profiles!audit_logs_actor_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (sp.action) query = query.eq("action", sp.action);
  if (sp.from) query = query.gte("created_at", `${sp.from}T00:00:00+07:00`);
  if (sp.to) query = query.lte("created_at", `${sp.to}T23:59:59+07:00`);

  const { data } = await query;
  const rows = (data ?? []) as unknown as {
    id: string;
    actor_role: string | null;
    action: string;
    entity: string;
    entity_id: string | null;
    meta: Record<string, unknown> | null;
    created_at: string;
    actor: { full_name: string } | null;
  }[];

  return (
    <div>
      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="action" className="field-label">Aksi</label>
          <select id="action" name="action" defaultValue={sp.action ?? ""} className="field min-w-[220px]">
            {ACTIONS.map((a) => (
              <option key={a || "all"} value={a}>{a || "Semua aksi"}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="from" className="field-label">Dari</label>
          <input id="from" type="date" name="from" defaultValue={sp.from ?? ""} className="field" />
        </div>
        <div>
          <label htmlFor="to" className="field-label">Sampai</label>
          <input id="to" type="date" name="to" defaultValue={sp.to ?? ""} className="field" />
        </div>
        <button className="pill-btn h-[46px]">Filter</button>
        <Link href="/admin/audit" className="pill-ghost h-[46px]">Reset</Link>
        <span className="ml-auto self-center text-xs text-nav-muted">{rows.length} baris terakhir</span>
      </form>

      {rows.length === 0 ? (
        <EmptyState title="Belum ada catatan audit" description="Aktivitas penting akan tercatat otomatis oleh fungsi database." icon="▤" />
      ) : (
        <div className="scroll-x rounded-tile bg-white shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <table className="data-table min-w-[900px]">
            <thead>
              <tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Entitas</th><th>Metadata</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-xs text-nav-muted">{formatDateTime(r.created_at)}</td>
                  <td>
                    <div className="text-sm font-medium">{r.actor?.full_name ?? "Sistem"}</div>
                    <div className="text-[10px] uppercase tracking-widest text-nav-muted">{r.actor_role ?? "—"}</div>
                  </td>
                  <td><span className="badge bg-black/[0.06]">{r.action}</span></td>
                  <td>
                    <div className="text-sm">{r.entity}</div>
                    {r.entity_id && <div className="font-mono text-[10px] text-nav-muted">{r.entity_id.slice(0, 8)}…</div>}
                  </td>
                  <td>
                    {r.meta && Object.keys(r.meta).length > 0 ? (
                      <details>
                        <summary className="cursor-pointer text-xs font-semibold underline underline-offset-2">Lihat</summary>
                        <pre className={cn("mt-1 max-w-[320px] overflow-x-auto rounded-lg bg-card-cream p-2 text-[10px] leading-relaxed")}>
                          {JSON.stringify(r.meta, null, 2)}
                        </pre>
                      </details>
                    ) : (
                      <span className="text-xs text-nav-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
