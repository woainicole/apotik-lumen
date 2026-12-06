"use client";

import { useActionState } from "react";
import { saveCategoryAction, saveZoneAction, type AdminState } from "@/lib/actions/admin";

const initial: AdminState = {};

export function CategoryForm() {
  const [state, action, pending] = useActionState(saveCategoryAction, initial);
  return (
    <form action={action} className="space-y-3">
      {state.error && <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>}
      {state.message && <div role="status" className="rounded-2xl bg-[#d9f2e5] px-4 py-3 text-sm text-[#146c47]">{state.message}</div>}
      <div>
        <label htmlFor="cat-name" className="field-label">Nama kategori</label>
        <input id="cat-name" name="name" className="field" placeholder="Contoh: Vitamin & Suplemen" required />
      </div>
      <button type="submit" disabled={pending} className="pill-btn w-full py-2.5">
        {pending ? "Menyimpan…" : "Tambah Kategori"}
      </button>
    </form>
  );
}

export function ZoneForm({ zones }: { zones: { district: string; fee: number; eta_minutes: number }[] }) {
  const [state, action, pending] = useActionState(saveZoneAction, initial);
  return (
    <form action={action} className="space-y-3">
      {state.error && <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>}
      {state.message && <div role="status" className="rounded-2xl bg-[#d9f2e5] px-4 py-3 text-sm text-[#146c47]">{state.message}</div>}
      <div>
        <label htmlFor="zone-district" className="field-label">Kecamatan</label>
        <input id="zone-district" name="district" className="field" list="zone-list" placeholder="Contoh: Kebayoran Baru" required />
        <datalist id="zone-list">
          {zones.map((z) => (
            <option key={z.district} value={z.district} />
          ))}
        </datalist>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="zone-fee" className="field-label">Ongkir (Rp)</label>
          <input id="zone-fee" name="fee" type="number" min={0} step={1000} className="field" placeholder="15000" required />
        </div>
        <div>
          <label htmlFor="zone-eta" className="field-label">Estimasi (menit)</label>
          <input id="zone-eta" name="eta_minutes" type="number" min={0} className="field" placeholder="60" required />
        </div>
      </div>
      <button type="submit" disabled={pending} className="pill-btn w-full py-2.5">
        {pending ? "Menyimpan…" : "Simpan Zona"}
      </button>
      <p className="text-[11px] text-nav-muted">Kecamatan yang sudah ada akan diperbarui (upsert).</p>
    </form>
  );
}
