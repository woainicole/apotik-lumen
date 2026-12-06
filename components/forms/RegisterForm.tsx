"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthState } from "@/lib/actions/auth";

const initial: AuthState = {};

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, initial);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">
          {state.error}
        </div>
      )}
      {state.message && (
        <div role="status" className="rounded-2xl bg-[#d9f2e5] px-4 py-3 text-sm text-[#146c47]">
          {state.message}
        </div>
      )}
      <div>
        <label htmlFor="full_name" className="field-label">Nama lengkap</label>
        <input id="full_name" name="full_name" autoComplete="name" required className="field" placeholder="Nama sesuai identitas" />
        {state.fields?.full_name && <p className="mt-1 text-xs text-danger">{state.fields.full_name}</p>}
      </div>
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="email" required className="field" placeholder="nama@email.com" />
        <p className="mt-1 text-xs text-nav-muted">Tidak harus email aktif, cukup berformat nama@domain.</p>
        {state.fields?.email && <p className="mt-1 text-xs text-danger">{state.fields.email}</p>}
      </div>
      <div>
        <label htmlFor="phone" className="field-label">Nomor telepon</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" className="field" placeholder="08xxxxxxxxxx" />
        <p className="mt-1 text-xs text-nav-muted">Opsional. Dipakai kurir untuk menghubungi Anda.</p>
        {state.fields?.phone && <p className="mt-1 text-xs text-danger">{state.fields.phone}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} aria-describedby="password-hint" className="field" />
          <p id="password-hint" className="mt-1 text-xs text-nav-muted">Minimal 8 karakter.</p>
          {state.fields?.password && <p className="mt-1 text-xs text-danger">{state.fields.password}</p>}
        </div>
        <div>
          <label htmlFor="confirm" className="field-label">Ulangi password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="field" />
          {state.fields?.confirm && <p className="mt-1 text-xs text-danger">{state.fields.confirm}</p>}
        </div>
      </div>
      <button type="submit" disabled={pending} className="pill-btn w-full py-3">
        {pending ? "Mendaftarkan…" : "Daftar sebagai Customer"}
      </button>
      <p className="text-center text-sm text-nav-muted">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-2">Masuk</Link>
      </p>
    </form>
  );
}
