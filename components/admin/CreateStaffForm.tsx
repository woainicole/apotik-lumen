"use client";

import { useActionState } from "react";
import { createStaffAction, type AdminState } from "@/lib/actions/admin";

const initial: AdminState = {};

export function CreateStaffForm() {
  const [state, action, pending] = useActionState(createStaffAction, initial);

  return (
    <form action={action} className="space-y-3">
      {state.error && (
        <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>
      )}
      {state.message && (
        <div role="status" className="rounded-2xl bg-[#d9f2e5] px-4 py-3 text-sm text-[#146c47]">{state.message}</div>
      )}

      <div>
        <label htmlFor="staff-name" className="field-label">Nama lengkap</label>
        <input id="staff-name" name="full_name" className="field" required />
        {state.fields?.full_name && <p className="mt-1 text-xs text-danger">{state.fields.full_name}</p>}
      </div>
      <div>
        <label htmlFor="staff-email" className="field-label">Email</label>
        <input id="staff-email" name="email" type="email" className="field" required />
        {state.fields?.email && <p className="mt-1 text-xs text-danger">{state.fields.email}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="staff-phone" className="field-label">Telepon</label>
          <input id="staff-phone" name="phone" className="field" placeholder="08…" />
        </div>
        <div>
          <label htmlFor="staff-role" className="field-label">Peran</label>
          <select id="staff-role" name="role" className="field" defaultValue="PEGAWAI">
            <option value="PEGAWAI">Pegawai</option>
            <option value="KURIR">Kurir</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="staff-password" className="field-label">Password awal</label>
        <input id="staff-password" name="password" type="password" minLength={8} className="field" required />
        {state.fields?.password && <p className="mt-1 text-xs text-danger">{state.fields.password}</p>}
      </div>
      <button type="submit" disabled={pending} className="pill-btn w-full py-2.5">
        {pending ? "Membuat akun…" : "Buat Akun Staf"}
      </button>
      <p className="text-[11px] text-nav-muted">
        Akun dibuat dengan email terkonfirmasi. Bagikan password awal secara aman; pengguna dapat menggantinya di Profil.
      </p>
    </form>
  );
}
