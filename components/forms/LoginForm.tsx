"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthState } from "@/lib/actions/auth";

const initial: AuthState = {};

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      {state.error && (
        <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="email" required className="field" placeholder="nama@email.com" />
        {state.fields?.email && <p className="mt-1 text-xs text-danger">{state.fields.email}</p>}
      </div>
      <div>
        <label htmlFor="password" className="field-label">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" placeholder="Minimal 8 karakter" />
        {state.fields?.password && <p className="mt-1 text-xs text-danger">{state.fields.password}</p>}
      </div>
      <button type="submit" disabled={pending} className="pill-btn w-full py-3">
        {pending ? "Memproses…" : "Masuk"}
      </button>
      <p className="text-center text-sm text-nav-muted">
        Belum punya akun?{" "}
        <Link href="/register" className="font-semibold text-ink underline underline-offset-2">Daftar</Link>
      </p>
    </form>
  );
}
