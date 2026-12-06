"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetPasswordAction, setActiveAction, setRoleAction } from "@/lib/actions/admin";
import { toast } from "@/components/ui/Toaster";

export function UserRowActions({
  userId,
  role,
  active,
  isSelf,
}: {
  userId: string;
  role: string;
  active: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [resetting, setResetting] = useState(false);
  const [password, setPassword] = useState("");

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) return toast(res.error ?? "Gagal.", "error");
      toast(success);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Ubah peran"
          className="field w-auto py-1.5 text-xs"
          value={role}
          disabled={pending || isSelf}
          onChange={(e) => {
            const next = e.target.value;
            if (!window.confirm(`Ubah peran menjadi ${next}?`)) return;
            run(() => setRoleAction(userId, next), "Peran diperbarui.");
          }}
        >
          <option value="CUSTOMER">CUSTOMER</option>
          <option value="PEGAWAI">PEGAWAI</option>
          <option value="KURIR">KURIR</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <button
          type="button"
          disabled={pending || isSelf}
          className={`text-xs font-semibold underline underline-offset-2 ${active ? "text-danger" : "text-ok"}`}
          onClick={() =>
            run(
              () => setActiveAction(userId, !active),
              active ? "Akun dinonaktifkan." : "Akun diaktifkan."
            )
          }
        >
          {active ? "Nonaktifkan" : "Aktifkan"}
        </button>
        <button
          type="button"
          disabled={pending}
          className="text-xs font-semibold underline underline-offset-2"
          onClick={() => setResetting((v) => !v)}
        >
          Reset password
        </button>
      </div>

      {resetting && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-nav-rule bg-white p-2">
          <input
            type="password"
            minLength={8}
            className="field w-auto flex-1 py-1.5 text-xs"
            placeholder="Password baru (min. 8)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-label="Password baru"
          />
          <button
            type="button"
            disabled={pending || password.length < 8}
            className="pill-btn px-3 py-1.5 text-xs"
            onClick={() => {
              run(async () => {
                const res = await resetPasswordAction(userId, password);
                if (res.ok) setPassword("");
                return res;
              }, "Password direset.");
            }}
          >
            Simpan
          </button>
        </div>
      )}
    </div>
  );
}
