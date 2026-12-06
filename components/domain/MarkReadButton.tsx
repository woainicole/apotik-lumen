"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { markNotificationsRead } from "@/lib/actions/orders";
import { toast } from "@/components/ui/Toaster";

export function MarkReadButton({ hasUnread }: { hasUnread: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (!hasUnread) return null;
  return (
    <button
      type="button"
      disabled={pending}
      className="pill-ghost"
      onClick={() =>
        startTransition(async () => {
          await markNotificationsRead();
          toast("Semua notifikasi ditandai dibaca.");
          router.refresh();
        })
      }
    >
      {pending ? "Memproses…" : "Tandai semua dibaca"}
    </button>
  );
}
