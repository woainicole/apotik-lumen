"use client";

import { useActionState } from "react";
import { changePassword, updateProfile, type ProfileState } from "@/lib/actions/profile";

const initial: ProfileState = {};

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string | null }) {
  const [state, action, pending] = useActionState(updateProfile, initial);
  return (
    <form action={action} className="space-y-4">
      {state.error && <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>}
      {state.message && <div role="status" className="rounded-2xl bg-[#d9f2e5] px-4 py-3 text-sm text-[#146c47]">{state.message}</div>}
      <div>
        <label htmlFor="full_name" className="field-label">Nama lengkap</label>
        <input id="full_name" name="full_name" defaultValue={fullName} className="field" required />
        {state.fields?.full_name && <p className="mt-1 text-xs text-danger">{state.fields.full_name}</p>}
      </div>
      <div>
        <label htmlFor="phone" className="field-label">Nomor telepon</label>
        <input id="phone" name="phone" defaultValue={phone ?? ""} className="field" />
        {state.fields?.phone && <p className="mt-1 text-xs text-danger">{state.fields.phone}</p>}
      </div>
      <button type="submit" disabled={pending} className="pill-btn">{pending ? "Menyimpan…" : "Simpan profil"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initial);
  return (
    <form action={action} className="space-y-4">
      {state.error && <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>}
      {state.message && <div role="status" className="rounded-2xl bg-[#d9f2e5] px-4 py-3 text-sm text-[#146c47]">{state.message}</div>}
      <div>
        <label htmlFor="password" className="field-label">Password baru</label>
        <input id="password" name="password" type="password" className="field" required />
        {state.fields?.password && <p className="mt-1 text-xs text-danger">{state.fields.password}</p>}
      </div>
      <div>
        <label htmlFor="confirm" className="field-label">Ulangi password</label>
        <input id="confirm" name="confirm" type="password" className="field" required />
        {state.fields?.confirm && <p className="mt-1 text-xs text-danger">{state.fields.confirm}</p>}
      </div>
      <button type="submit" disabled={pending} className="pill-ghost">{pending ? "Menyimpan…" : "Ubah password"}</button>
    </form>
  );
}
