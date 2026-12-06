"use client";

import { useActionState } from "react";
import { saveSettingsAction, type AdminState } from "@/lib/actions/admin";

const initial: AdminState = {};

type Props = { settings: Record<string, string> };

function Field({
  name,
  label,
  hint,
  value,
  type = "text",
  min,
}: {
  name: string;
  label: string;
  hint?: string;
  value: string;
  type?: string;
  min?: number;
}) {
  return (
    <div>
      <label htmlFor={name} className="field-label">{label}</label>
      {type === "textarea" ? (
        <textarea id={name} name={name} defaultValue={value} className="field min-h-[80px]" />
      ) : (
        <input id={name} name={name} type={type} min={min} defaultValue={value} className="field" />
      )}
      {hint && <p className="mt-1 text-[11px] text-nav-muted">{hint}</p>}
    </div>
  );
}

export function SettingsForm({ settings }: Props) {
  const [state, action, pending] = useActionState(saveSettingsAction, initial);

  return (
    <form action={action} className="space-y-6">
      {state.error && <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>}
      {state.message && <div role="status" className="rounded-2xl bg-[#d9f2e5] px-4 py-3 text-sm text-[#146c47]">{state.message}</div>}

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h2 className="display-sm mb-4 text-lg">Identitas toko</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="store_name" label="Nama toko" value={settings.store_name ?? "APOTIK LUMEN"} />
          <Field name="store_phone" label="Telepon toko" value={settings.store_phone ?? ""} />
          <div className="sm:col-span-2">
            <Field name="store_address" label="Alamat toko" value={settings.store_address ?? ""} type="textarea" />
          </div>
        </div>
      </section>

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h2 className="display-sm mb-4 text-lg">Ongkir</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="free_shipping_min"
            label="Gratis ongkir mulai (Rp)"
            value={settings.free_shipping_min ?? "150000"}
            type="number"
            min={0}
            hint="Subtotal ≥ nilai ini membuat ongkir 0."
          />
          <Field
            name="default_shipping_fee"
            label="Ongkir default (Rp)"
            value={settings.default_shipping_fee ?? "15000"}
            type="number"
            min={0}
            hint="Dipakai bila kecamatan tidak punya zona."
          />
        </div>
      </section>

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h2 className="display-sm mb-4 text-lg">Persediaan &amp; obat</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="safe_expiry_days"
            label="Ambang layak jual (hari)"
            value={settings.safe_expiry_days ?? "30"}
            type="number"
            min={0}
            hint="Batch dengan sisa umur ≤ nilai ini tidak dialokasikan FEFO."
          />
          <Field
            name="near_expiry_days"
            label="Ambang near-expiry (hari)"
            value={settings.near_expiry_days ?? "60"}
            type="number"
            min={0}
            hint="Batas peringatan kedaluwarsa di dashboard."
          />
          <Field
            name="max_qty_keras"
            label="Maks. qty obat keras / produk"
            value={settings.max_qty_keras ?? "3"}
            type="number"
            min={1}
          />
          <Field
            name="opname_approval_threshold"
            label="Ambang approval opname (Rp)"
            value={settings.opname_approval_threshold ?? "500000"}
            type="number"
            min={0}
            hint="Selisih di atas nilai ini perlu persetujuan admin."
          />
        </div>
      </section>

      <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h2 className="display-sm mb-4 text-lg">Demo &amp; laporan</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="popular_window_days"
            label="Jendela produk terpopuler (hari)"
            value={settings.popular_window_days ?? "30"}
            type="number"
            min={1}
          />
          <Field
            name="dummy_bank_account"
            label="Rekening demo transfer"
            value={settings.dummy_bank_account ?? ""}
          />
        </div>
        <p className="mt-3 text-[11px] text-nav-muted">
          Rekening ini hanya untuk demo dan ditampilkan pada instruksi transfer manual.
        </p>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <button type="submit" disabled={pending} className="pill-btn px-6 py-3 shadow-lg">
          {pending ? "Menyimpan…" : "Simpan Pengaturan"}
        </button>
      </div>
    </form>
  );
}
