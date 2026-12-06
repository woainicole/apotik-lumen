import Link from "next/link";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/date";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { CreateStaffForm } from "@/components/admin/CreateStaffForm";
import { UserRowActions } from "@/components/admin/UserRowActions";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manajemen Pengguna" };

const ROLES = ["", "CUSTOMER", "PEGAWAI", "KURIR", "ADMIN"];
const roleTone: Record<string, "neutral" | "info" | "warn" | "ok" | "dark"> = {
  CUSTOMER: "neutral",
  PEGAWAI: "info",
  KURIR: "warn",
  ADMIN: "dark",
};

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const { user } = await getSession();
  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    .select("id,full_name,phone,role,is_active,created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  if (sp.role) query = query.eq("role", sp.role);
  if (sp.status === "aktif") query = query.eq("is_active", true);
  if (sp.status === "nonaktif") query = query.eq("is_active", false);
  if (sp.q) query = query.or(`full_name.ilike.%${sp.q}%,phone.ilike.%${sp.q}%`);

  const { data } = await query;
  const rows = (data ?? []) as {
    id: string;
    full_name: string;
    phone: string | null;
    role: string;
    is_active: boolean;
    created_at: string;
  }[];

  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.role] = (counts[r.role] ?? 0) + 1;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.8fr_1fr]">
      <div>
        <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Filter peran">
          {ROLES.map((r) => (
            <Link
              key={r || "all"}
              href={r ? `/admin/pengguna?role=${r}` : "/admin/pengguna"}
              className={cn(
                "rounded-full border border-nav-rule px-3 py-1.5 text-xs font-semibold",
                (sp.role ?? "") === r ? "bg-ink text-white" : "bg-white"
              )}
            >
              {r ? `${r} (${counts[r] ?? 0})` : "Semua"}
            </Link>
          ))}
        </div>

        <form method="get" className="mb-3 flex flex-wrap items-end gap-2">
          {sp.role && <input type="hidden" name="role" value={sp.role} />}
          <div className="min-w-[200px] flex-1">
            <label htmlFor="q" className="field-label">Cari nama / telepon</label>
            <input id="q" name="q" defaultValue={sp.q ?? ""} className="field" placeholder="Nama atau 08…" />
          </div>
          <div>
            <label htmlFor="status" className="field-label">Status</label>
            <select id="status" name="status" defaultValue={sp.status ?? ""} className="field min-w-[130px]">
              <option value="">Semua</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>
          <button className="pill-btn h-[46px]">Filter</button>
          <Link href="/admin/pengguna" className="pill-ghost h-[46px]">Reset</Link>
        </form>

        {rows.length === 0 ? (
          <EmptyState title="Tidak ada pengguna" description="Ubah filter atau buat akun staf baru." />
        ) : (
          <div className="scroll-x rounded-tile bg-white shadow-[inset_0_0_0_1px_var(--nav-line)]">
            <table className="data-table min-w-[860px]">
              <thead>
                <tr><th>Nama</th><th>Telepon</th><th>Peran</th><th>Status</th><th>Dibuat</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="font-medium">
                        {r.full_name}
                        {r.id === user?.id && <span className="ml-1 text-[10px] font-semibold text-nav-muted">(Anda)</span>}
                      </div>
                      <div className="font-mono text-[10px] text-nav-muted">{r.id.slice(0, 8)}…</div>
                    </td>
                    <td className="text-sm">{r.phone ?? "—"}</td>
                    <td><Badge tone={roleTone[r.role] ?? "neutral"}>{r.role}</Badge></td>
                    <td>{r.is_active ? <Badge tone="ok">Aktif</Badge> : <Badge tone="danger">Nonaktif</Badge>}</td>
                    <td className="text-xs text-nav-muted">{formatDate(r.created_at)}</td>
                    <td>
                      <UserRowActions
                        userId={r.id}
                        role={r.role}
                        active={r.is_active}
                        isSelf={r.id === user?.id}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-[11px] text-nav-muted">
          Email akun tersimpan di Supabase Auth dan tidak ditampilkan di sini. Peran dan status hanya dapat diubah lewat RPC admin.
        </p>
      </div>

      <aside className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)] lg:sticky lg:top-6">
        <h2 className="display-sm mb-1 text-lg">Buat akun staf</h2>
        <p className="mb-4 text-xs text-nav-muted">
          Untuk pegawai, kurir, atau admin baru. Customer mendaftar sendiri lewat halaman publik.
        </p>
        <CreateStaffForm />
      </aside>
    </div>
  );
}
