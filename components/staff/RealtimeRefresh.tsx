"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function RealtimeRefresh({ tables }: { tables: string[] }) {
  const router = useRouter();
  const key = tables.join(",");
  useEffect(() => {
    const supabase = createClient();
    let polling: ReturnType<typeof setInterval> | null = null;
    let channel = supabase.channel("staff-refresh");
    for (const table of key.split(",")) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () => router.refresh());
    }
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED" && polling) {
        clearInterval(polling);
        polling = null;
      }
      if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && !polling) {
        polling = setInterval(() => router.refresh(), 15000);
      }
    });
    const fallback = setTimeout(() => {
      if (!polling) polling = setInterval(() => router.refresh(), 15000);
    }, 6000);
    return () => {
      clearTimeout(fallback);
      if (polling) clearInterval(polling);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, key]);
  return null;
}
