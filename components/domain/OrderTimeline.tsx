import { formatDateTime, timeAgo } from "@/lib/date";
import { ORDER_STATUS_LABEL } from "@/lib/orderStatus";
import { cn } from "@/lib/cn";

export type TimelineEvent = {
  id: string;
  status: string;
  note: string | null;
  actor_role: string | null;
  created_at: string;
};

export function OrderTimeline({ events }: { events: TimelineEvent[] }) {
  if (!events.length) {
    return <p className="text-sm text-nav-muted">Belum ada riwayat status.</p>;
  }
  return (
    <ol className="relative space-y-0">
      {events.map((e, i) => (
        <li key={e.id} className="relative flex gap-4 pb-6 last:pb-0">
          {i < events.length - 1 && (
            <span className="absolute left-[9px] top-5 h-full w-px bg-nav-rule" aria-hidden />
          )}
          <span
            className={cn(
              "relative z-10 mt-1 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border-2 border-white",
              i === 0 ? "bg-ink" : "bg-nav-rule"
            )}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold text-sm">{ORDER_STATUS_LABEL[e.status] ?? e.status}</span>
              <span className="text-[11px] text-nav-muted" title={formatDateTime(e.created_at)}>
                {timeAgo(e.created_at)}
              </span>
            </div>
            {e.note && <p className="mt-0.5 text-sm text-nav-muted">{e.note}</p>}
            <p className="mt-0.5 text-[11px] text-nav-muted/80">
              {formatDateTime(e.created_at)} · {e.actor_role ?? "SISTEM"}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
