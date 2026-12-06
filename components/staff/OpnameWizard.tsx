"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createOpnameAction } from "@/lib/actions/opname";
import { toast } from "@/components/ui/Toaster";
import { cn } from "@/lib/cn";

type Option = { id: string; name: string };

export function OpnameWizard({
  categories,
  products,
}: {
  categories: Option[];
  products: (Option & { sku: string })[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [type, setType] = useState<"ALL" | "CATEGORY" | "PRODUCTS">("ALL");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");

  const filtered = products.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase())
  );

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function submit() {
    const ids = type === "ALL" ? [] : type === "CATEGORY" ? [categoryId] : selected;
    if (type !== "ALL" && ids.filter(Boolean).length === 0) {
      return toast("Pilih minimal satu cakupan.", "error");
    }
    startTransition(async () => {
      const res = await createOpnameAction(type, ids, note);
      if (!res.ok) return toast(res.error ?? "Gagal membuat sesi.", "error");
      toast(`Sesi ${res.code} dibuat.`);
      router.push(`/pegawai/opname/${res.id}`);
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-3">
        {[
          { value: "ALL" as const, label: "Semua batch", desc: "Seluruh stok aktif" },
          { value: "CATEGORY" as const, label: "Per kategori", desc: "Satu kategori produk" },
          { value: "PRODUCTS" as const, label: "Pilih produk", desc: "Produk tertentu saja" },
        ].map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => setType(o.value)}
            className={cn(
              "rounded-2xl border p-3 text-left text-sm transition",
              type === o.value ? "border-ink bg-brand-yellow/30" : "border-nav-rule hover:bg-black/[0.02]"
            )}
          >
            <span className="block font-semibold">{o.label}</span>
            <span className="block text-xs text-nav-muted">{o.desc}</span>
          </button>
        ))}
      </div>

      {type === "CATEGORY" && (
        <div>
          <label htmlFor="opname-cat" className="field-label">Kategori</label>
          <select id="opname-cat" className="field" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      {type === "PRODUCTS" && (
        <div>
          <label htmlFor="opname-search" className="field-label">Cari produk</label>
          <input id="opname-search" className="field" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nama atau SKU" />
          <div className="mt-2 max-h-56 overflow-y-auto rounded-2xl border border-nav-rule bg-white p-2">
            {filtered.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-black/[0.03]">
                <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} className="accent-black" />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <span className="text-[11px] text-nav-muted">{p.sku}</span>
              </label>
            ))}
            {filtered.length === 0 && <p className="px-2 py-3 text-xs text-nav-muted">Tidak ada produk cocok.</p>}
          </div>
          <p className="mt-1 text-xs text-nav-muted">{selected.length} produk dipilih.</p>
        </div>
      )}

      <div>
        <label htmlFor="opname-note" className="field-label">Catatan sesi (opsional)</label>
        <input id="opname-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opname bulanan / spot check" />
      </div>

      <button type="button" onClick={submit} disabled={pending} className="pill-btn w-full py-2.5">
        {pending ? "Membuat sesi…" : "Buat Sesi Opname"}
      </button>
    </div>
  );
}
