import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, timeAgo } from "@/lib/date";
import { EmptyState } from "@/components/ui/primitives";
import { MarkReadButton } from "@/components/domain/MarkReadButton";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifikasi" };

export default async function NotificationsPage() {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/notifikasi");

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("id,title,body,link,read_at,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const unread = (notifications ?? []).filter((n) => !n.read_at).length;

  return (
    <div className="mx-auto max-w-[860px] px-4 py-8 md:px-6 md:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-xs mb-1">Akun</div>
          <h1 className="display-xl text-[clamp(38px,7vw,56px)]">Notifikasi</h1>
          <p className="mt-1 text-sm text-nav-muted">{unread} belum dibaca dari {notifications?.length ?? 0} notifikasi.</p>
        </div>
        <MarkReadButton hasUnread={unread > 0} />
      </div>

      {(notifications ?? []).length === 0 ? (
        <EmptyState title="Tidak ada notifikasi" description="Pemberitahuan status pesanan dan tugas akan muncul di sini." icon="◔" />
      ) : (
        <ul className="space-y-2">
          {(notifications ?? []).map((n) => (
            <li
              key={n.id}
              className={cn(
                "rounded-tile p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]",
                n.read_at ? "bg-white" : "bg-brand-yellow/40"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {!n.read_at && <span className="h-2 w-2 rounded-full bg-brand-red" aria-label="Belum dibaca" />}
                    <span className="font-semibold text-sm">{n.title}</span>
                  </div>
                  <p className="mt-1 text-sm text-nav-muted">{n.body}</p>
                  {n.link && (
                    <Link href={n.link} className="mt-2 inline-block text-xs font-semibold underline underline-offset-2">
                      Buka →
                    </Link>
                  )}
                </div>
                <time className="shrink-0 text-[11px] text-nav-muted" title={formatDateTime(n.created_at)}>
                  {timeAgo(n.created_at)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
