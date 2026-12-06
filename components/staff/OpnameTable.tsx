"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOpnameAction, submitOpnameAction } from "@/lib/actions/opname";
import { toast } from "@/components/ui/Toaster";

export type OpnameItem = {
  id: string;
  product_name: string;
  sku: string;
  batch_no: string;
  expiry_date: string;
  system_qty_snapshot: number;
  system_qty_at_submit: number | null;
  physical_qty: number | null;
  reason: string | null;
  note: string | null;
  drifted: boolean;
};

type Entry = { physical: string; reason: string; note: string };

export function OpnameTable({ sessionId, items, editable }: { sessionId: string; items: OpnameItem[]; editable: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(
      items.map((it) => [
        it.id,
        {
          physical: it.physical_qty === null ? "" : String(it.physical_qty),
          reason: it.reason ?? "",
          note: it.note ?? "",
        },
      ])
    )
  );

  const summary = useMemo(() => {
    let filled = 0;
    let diffCount = 0;
    let absDiff = 0;
    let reasonMissing = 0;
    for (const it of items) {
      const e = entries[it.id];
      if (e?.physical !== "" && e?.physical !== undefined) filled++;
      const sys = it.system_qty_at_submit ?? it.system_qty_snapshot;
      const physical = e?.physical === "" || e?.physical === undefined ? null : Number(e.physical);
      if (physical !== null && physical !== sys) {
        diffCount++;
        absDiff += Math.abs(physical - sys);
        if (!e.reason.trim()) reasonMissing++;
      }
    }
    return { filled, diffCount, absDiff, reasonMissing };
  }, [entries, items]);

  function update(id: string, patch: Partial<Entry>) {
    setEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  function payload() {
    return items.map((it) => ({
      item_id: it.id,
      physical_qty: entries[it.id]?.physical === "" ? null : Number(entries[it.id]?.physical),
      reason: entries[it.id]?.reason ?? "",
      note: entries[it.id]?.note ?? "",
    }));
  }

  function save(silent = false) {
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const res = await saveOpnameAction(sessionId, payload());
        if (!res.ok) {
          toast(res.error ?? "Gagal menyimpan draft.", "error");
          resolve(false);
          return;
        }
        if (!silent) toast("Draft opname disimpan.");
        resolve(true);
      });
    });
  }

  async function submit(confirmDrift = false) {
    const ok = await save(true);
    if (!ok) return;
    startTransition(async () => {
      const res = await submitOpnameAction(sessionId, confirmDrift);
      if (!res.ok) {
        if (res.error?.includes("DRIFT_PERLU_KONFIRMASI")) {
          const yes = window.confirm(
            "Stok berubah sejak snapshot sesi dibuat. Lanjutkan submit dengan stok terbaru sebagai pembanding?"
          );
          if (yes) return submit(true);
        }
        return toast(res.error ?? "Gagal submit opname.", "error");
      }
      toast(res.status === "APPLIED" ? "Opname diterapkan, stok diperbarui." : "Opname dikirim untuk approval admin.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div className="rounded-2xl bg-white p-3 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <div className="label-xs">Terisi</div>
          <div className="display-sm text-xl">{summary.filled}/{items.length}</div>
        </div>
        <div className="rounded-2xl bg-white p-3 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <div className="label-xs">Item selisih</div>
          <div className="display-sm text-xl">{summary.diffCount}</div>
        </div>
        <div className="rounded-2xl bg-white p-3 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <div className="label-xs">Total |selisih|</div>
          <div className="display-sm text-xl">{summary.absDiff}</div>
        </div>
      </div>

      <div className="scroll-x rounded-tile bg-white shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <table className="data-table min-w-[1000px]">
          <thead>
            <tr>
              <th>Produk</th><th>Batch</th><th>Exp</th><th>Sistem</th><th>Fisik</th><th>Selisih</th><th>Alasan</th><th>Catatan</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const e = entries[it.id] ?? { physical: "", reason: "", note: "" };
              const sys = it.system_qty_at_submit ?? it.system_qty_snapshot;
              const physical = e.physical === "" ? null : Number(e.physical);
              const diff = physical === null ? null : physical - sys;
              const needsReason = diff !== null && diff !== 0 && !e.reason.trim();
              return (
                <tr key={it.id} className={it.drifted ? "bg-brand-yellow/20" : undefined}>
                  <td>
                    <div className="font-medium">{it.product_name}</div>
                    <div className="text-[11px] text-nav-muted">{it.sku}{it.drifted ? " · drifted" : ""}</div>
                  </td>
                  <td className="font-mono text-xs">{it.batch_no}</td>
                  <td className="text-xs">{it.expiry_date}</td>
                  <td className="tabular-nums">{sys}</td>
                  <td>
                    {editable ? (
                      <input
                        type="number"
                        min={0}
                        aria-label={`Qty fisik ${it.product_name}`}
                        value={e.physical}
                        onChange={(ev) => update(it.id, { physical: ev.target.value })}
                        className="field w-24 py-1.5 text-sm"
                        placeholder="—"
                      />
                    ) : (
                      <span className="tabular-nums">{it.physical_qty ?? "—"}</span>
                    )}
                  </td>
                  <td className={`tabular-nums font-semibold ${diff === null ? "text-nav-muted" : diff < 0 ? "text-danger" : diff > 0 ? "text-ok" : ""}`}>
                    {diff === null ? "—" : diff > 0 ? `+${diff}` : diff}
                  </td>
                  <td>
                    {editable ? (
                      <input
                        list="opname-reason-options"
                        aria-label={`Alasan ${it.product_name}`}
                        value={e.reason}
                        onChange={(ev) => update(it.id, { reason: ev.target.value })}
                        className={`field min-w-[150px] py-1.5 text-xs ${needsReason ? "border-danger" : ""}`}
                        placeholder={diff !== null && diff !== 0 ? "Pilih/isi (mis. kedaluwarsa)" : "Opsional"}
                      />
                    ) : (
                      <span className="text-xs">{it.reason ?? "—"}</span>
                    )}
                  </td>
                  <td>
                    {editable ? (
                      <input
                        aria-label={`Catatan ${it.product_name}`}
                        value={e.note}
                        onChange={(ev) => update(it.id, { note: ev.target.value })}
                        className="field min-w-[140px] py-1.5 text-xs"
                        placeholder="Opsional"
                      />
                    ) : (
                      <span className="text-xs">{it.note ?? "—"}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <datalist id="opname-reason-options">
        <option value="rusak" />
        <option value="hilang" />
        <option value="salah hitung" />
        <option value="kedaluwarsa" />
        <option value="lainnya" />
      </datalist>

      {editable && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => save()} disabled={pending} className="pill-ghost">Simpan Draft</button>
          <button
            type="button"
            onClick={() => submit(false)}
            disabled={pending || summary.filled < items.length || summary.reasonMissing > 0}
            className="pill-btn"
          >
            {pending ? "Memproses…" : "Submit Opname"}
          </button>
          {summary.reasonMissing > 0 && (
            <span className="self-center text-xs text-danger">
              {summary.reasonMissing} item selisih belum diisi alasannya.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
