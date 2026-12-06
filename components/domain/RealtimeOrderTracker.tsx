"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/components/ui/Toaster";
import { ORDER_STATUS_LABEL } from "@/lib/orderStatus";

export function RealtimeOrderTracker({ orderId }: { orderId: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let polling: ReturnType<typeof setInterval> | null = null;

    const refresh = () => {
      if (active) router.refresh();
    };

    const channel = supabase
      .channel(`order-${orderId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_events", filter: `order_id=eq.${orderId}` },
        (payload) => {
          const status = (payload.new as { status?: string })?.status;
          if (status) toast(`Status pesanan diperbarui: ${ORDER_STATUS_LABEL[status] ?? status}.`);
          refresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` },
        () => refresh()
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (polling) {
            clearInterval(polling);
            polling = null;
          }
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          if (!polling) polling = setInterval(refresh, 15000);
        }
      });

    const fallback = setTimeout(() => {
      if (!polling) polling = setInterval(refresh, 15000);
    }, 5000);

    return () => {
      active = false;
      clearTimeout(fallback);
      if (polling) clearInterval(polling);
      supabase.removeChannel(channel);
    };
  }, [orderId, router]);

  return (
    <div className="flex items-center gap-2 text-[11px] text-nav-muted">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-ok" />
      </span>
      Diperbarui otomatis secara realtime
    </div>
  );
}
