"use client";

import { useEffect, useState } from "react";

type ToastItem = { id: number; message: string; tone: "ok" | "error" };

export function toast(message: string, tone: "ok" | "error" = "ok") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("lumen-toast", { detail: { message, tone } }));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    let counter = 0;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ message: string; tone: "ok" | "error" }>).detail;
      const id = ++counter;
      setItems((prev) => [...prev, { id, ...detail }]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3800);
    };
    window.addEventListener("lumen-toast", handler);
    return () => window.removeEventListener("lumen-toast", handler);
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ${
            t.tone === "error" ? "bg-brand-red text-ink" : "bg-ink text-white"
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
