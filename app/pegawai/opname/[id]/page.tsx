import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import { Badge } from "@/components/ui/primitives";
import { OpnameTable, type OpnameItem } from "@/components/staff/OpnameTable";
import { OpnameApprovalActions } from "@/components/staff/OpnameApprovalActions";
import { OpnameExportButtons } from "@/components/staff/OpnameExportButtons";

export const dynamic = "force-dynamic";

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

export default async function OpnameDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await getSession();
  const supabase = await createClient();

  const { data: sessionData } = await supabase
    .from("opname_sessions")
    .select(
      "id,code,status,scope,note,total_abs_diff_value,created_at,submitted_at,approved_at,reject_reason,creator:profiles!opname_sessions_created_by_fkey(full_name),approver:profiles!opname_sessions_approved_by_fkey(full_name)"
    )
    .eq("id", id)
    .maybeSingle();

  const session = sessionData as unknown as {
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
    approver: { full_name: string } | null;
  } | null;
  if (!session) notFound();

  const { data: rawItems } = await supabase
    .from("opname_items")
    .select(
      "id,product_id,batch_id,system_qty_snapshot,system_qty_at_submit,physical_qty,reason,note,drifted,products(name,sku),stock_batches(batch_no,expiry_date)"
    )
    .eq("session_id", id)
    .order("id");

  const items: OpnameItem[] = ((rawItems ?? []) as unknown as {
    id: string;
    system_qty_snapshot: number;
    system_qty_at_submit: number | null;
    physical_qty: number | null;
    reason: string | null;
    note: string | null;
    drifted: boolean;
    products: { name: string; sku: string } | null;
    stock_batches: { batch_no: string; expiry_date: string } | null;
  }[]).map((it) => ({
    id: it.id,
    product_name: it.products?.name ?? "Produk",
    sku: it.products?.sku ?? "—",
    batch_no: it.stock_batches?.batch_no ?? "—",
    expiry_date: it.stock_batches?.expiry_date ?? "—",
    system_qty_snapshot: it.system_qty_snapshot,
    system_qty_at_submit: it.system_qty_at_submit,
    physical_qty: it.physical_qty,
    reason: it.reason,
    note: it.note,
    drifted: it.drifted,
  }));

  const editable = session.status === "DRAFT";
  const driftedCount = items.filter((i) => i.drifted).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/pegawai/opname" className="text-xs text-nav-muted underline underline-offset-2">← Daftar opname</Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2 className="display-sm text-2xl">{session.code}</h2>
            <Badge tone={statusTone[session.status] ?? "neutral"}>{statusLabel[session.status] ?? session.status}</Badge>
          </div>
          <p className="mt-1 text-xs text-nav-muted">
            Dibuat {formatDateTime(session.created_at)} oleh {session.creator?.full_name ?? "—"}
            {session.submitted_at ? ` · disubmit ${formatDateTime(session.submitted_at)}` : ""}
            {session.approved_at ? ` · diproses ${formatDateTime(session.approved_at)}` : ""}
          </p>
          {session.note && <p className="mt-1 text-sm">{session.note}</p>}
        </div>
        <div className="flex flex-col items-end gap-2 text-right text-sm">
          <div>
            <div className="label-xs">Total |selisih|</div>
            <div className="display-sm text-xl">
              {session.total_abs_diff_value !== null ? formatRupiah(session.total_abs_diff_value) : "—"}
            </div>
            {session.approver && <p className="text-xs text-nav-muted">Approver: {session.approver.full_name}</p>}
          </div>
          <OpnameExportButtons code={session.code} items={items} />
        </div>
      </div>

      {session.status === "REJECTED" && session.reject_reason && (
        <div className="rounded-tile bg-[#fbe0da] p-4 text-sm text-[#8c2b1a]">
          <strong>Ditolak:</strong> {session.reject_reason}. Stok tidak diubah.
        </div>
      )}
      {driftedCount > 0 && (
        <div className="rounded-tile bg-brand-yellow p-4 text-sm">
          <strong>{driftedCount} item drifted</strong> — stok berubah sejak snapshot dibuat. Nilai sistem
          saat submit akan dipakai sebagai pembanding.
        </div>
      )}
      {session.status === "PENDING_APPROVAL" && profile?.role === "ADMIN" && (
        <div className="rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h3 className="display-sm mb-2 text-lg">Approval admin</h3>
          <OpnameApprovalActions sessionId={session.id} />
        </div>
      )}

      <OpnameTable sessionId={session.id} items={items} editable={editable} />

      {!editable && (
        <p className="text-xs text-nav-muted">
          Sesi ini sudah tidak dapat diubah. Riwayat lengkap tersedia di laporan opname.
        </p>
      )}
    </div>
  );
}
