"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { saveAddress, type AddressState } from "@/lib/actions/address";

const initial: AddressState = {};

type Address = {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  street: string;
  district: string;
  city: string;
  postal_code: string;
  notes: string | null;
  is_default: boolean;
};

export function AddressForm({ zones, address }: { zones: { district: string; fee: number; eta_minutes: number }[]; address?: Address | null }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(saveAddress, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state.ok, router]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <input type="hidden" name="id" value={address?.id ?? ""} />
      {state.error && (
        <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="label" className="field-label">Label alamat</label>
          <input id="label" name="label" defaultValue={address?.label ?? ""} className="field" placeholder="Rumah / Kos / Kantor" required />
          {state.fields?.label && <p className="mt-1 text-xs text-danger">{state.fields.label}</p>}
        </div>
        <div>
          <label htmlFor="recipient" className="field-label">Nama penerima</label>
          <input id="recipient" name="recipient" defaultValue={address?.recipient ?? ""} className="field" required />
          {state.fields?.recipient && <p className="mt-1 text-xs text-danger">{state.fields.recipient}</p>}
        </div>
        <div>
          <label htmlFor="phone" className="field-label">Telepon penerima</label>
          <input id="phone" name="phone" defaultValue={address?.phone ?? ""} className="field" placeholder="08xxxxxxxxxx" required />
          {state.fields?.phone && <p className="mt-1 text-xs text-danger">{state.fields.phone}</p>}
        </div>
        <div>
          <label htmlFor="district" className="field-label">Kecamatan (zona ongkir)</label>
          <select id="district" name="district" defaultValue={address?.district ?? ""} className="field" required>
            <option value="">Pilih kecamatan</option>
            {zones.map((z) => (
              <option key={z.district} value={z.district}>
                {z.district} — Rp {z.fee.toLocaleString("id-ID")} (±{z.eta_minutes} mnt)
              </option>
            ))}
          </select>
          {state.fields?.district && <p className="mt-1 text-xs text-danger">{state.fields.district}</p>}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="street" className="field-label">Alamat lengkap</label>
          <input id="street" name="street" defaultValue={address?.street ?? ""} className="field" placeholder="Jalan, nomor, RT/RW" required />
          {state.fields?.street && <p className="mt-1 text-xs text-danger">{state.fields.street}</p>}
        </div>
        <div>
          <label htmlFor="city" className="field-label">Kota</label>
          <input id="city" name="city" defaultValue={address?.city ?? "Jakarta Selatan"} className="field" required />
          {state.fields?.city && <p className="mt-1 text-xs text-danger">{state.fields.city}</p>}
        </div>
        <div>
          <label htmlFor="postal_code" className="field-label">Kode pos</label>
          <input id="postal_code" name="postal_code" defaultValue={address?.postal_code ?? ""} className="field" inputMode="numeric" required />
          {state.fields?.postal_code && <p className="mt-1 text-xs text-danger">{state.fields.postal_code}</p>}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notes" className="field-label">Catatan kurir (opsional)</label>
          <input id="notes" name="notes" defaultValue={address?.notes ?? ""} className="field" placeholder="Patokan, lantai, jam antar" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_default" defaultChecked={address?.is_default ?? false} className="accent-black" />
        Jadikan alamat utama
      </label>
      <button type="submit" disabled={pending} className="pill-btn">
        {pending ? "Menyimpan…" : address ? "Simpan perubahan" : "Tambah alamat"}
      </button>
    </form>
  );
}
