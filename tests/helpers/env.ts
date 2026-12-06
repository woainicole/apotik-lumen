import dns from "node:dns";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

dns.setDefaultResultOrder("ipv4first");

/** Muat .env.local untuk tes integrasi (dipanggil sekali saat modul diimpor). */
export function loadTestEnv() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}

export const hasLiveEnv = (() => {
  loadTestEnv();
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
})();

export const hasAdminEnv = (() => {
  loadTestEnv();
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
})();

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Demo1234!";

export function anonClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

export function adminClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

export async function signInAs(email: string): Promise<SupabaseClient> {
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const c = anonClient();
    const { error } = await c.auth.signInWithPassword({ email, password: DEMO_PASSWORD });
    if (!error) return c;
    lastErr = new Error(`login ${email}: ${error.message}`);
    if (!error.message.includes("fetch failed")) break;
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  throw lastErr ?? new Error(`login ${email}: unknown error`);
}
