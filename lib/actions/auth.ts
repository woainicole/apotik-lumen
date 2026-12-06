"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { roleHome, type UserRole } from "@/lib/roles";

export type AuthState = { error?: string; message?: string; fields?: Record<string, string> };

// Email tidak harus asli/aktif (tidak ada verifikasi), cukup berbentuk "nama@domain".
// Contoh yang boleh: budi@gmail.com, customer1@lokal.test, budi@test.
const looseEmail = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Email wajib diisi")
  .regex(/^[^\s@]+@[^\s@]+$/, "Format harus seperti nama@domain");

const loginSchema = z.object({
  email: looseEmail,
  password: z.string().min(8, "Password minimal 8 karakter"),
});

const registerSchema = z.object({
  full_name: z.string().min(3, "Nama minimal 3 karakter"),
  email: looseEmail,
  phone: z.string().min(8, "Nomor telepon minimal 8 digit").optional().or(z.literal("")),
  password: z.string().min(8, "Password minimal 8 karakter"),
  confirm: z.string(),
});

function zodFields(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) out[String(issue.path[0])] = issue.message;
  return out;
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Periksa kembali data Anda.", fields: zodFields(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return { error: "Email atau password salah. Periksa kembali lalu coba lagi." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { error: "Akun ini tidak aktif. Hubungi admin apotik." };
  }

  const next = String(formData.get("next") ?? "");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "";
  const dest = safeNext || roleHome[profile.role as UserRole];
  redirect(dest);
}

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: "Periksa kembali data Anda.", fields: zodFields(parsed.error) };
  if (parsed.data.password !== parsed.data.confirm) {
    return { error: "Konfirmasi password tidak sama.", fields: { confirm: "Password tidak sama" } };
  }

  // Buat akun lewat admin API dengan email_confirm: true supaya tidak perlu verifikasi email.
  // Profil (role CUSTOMER) dibuat otomatis oleh trigger handle_new_user.
  const admin = createAdminClient();
  const { error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: {
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
    },
  });

  if (createError) {
    const msg = createError.message.toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return { error: "Email ini sudah terdaftar. Silakan masuk atau pakai email lain.", fields: { email: "Email sudah terdaftar" } };
    }
    return { error: "Pendaftaran gagal. Coba lagi atau pakai email lain." };
  }

  // Langsung masuk setelah daftar.
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (signInError) {
    return { message: "Pendaftaran berhasil. Silakan masuk dengan email dan password Anda." };
  }
  redirect("/");
}

export async function logoutAction() {
  const supabase = await createClient();
  try {
    // scope "local": cukup mengakhiri sesi di perangkat ini dan tidak bergantung pada round-trip global.
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Abaikan: cookie dihapus paksa di bawah supaya logout tetap berhasil.
  }

  // Jaring pengaman: signOut bisa gagal (jaringan/token basi) tanpa menghapus cookie.
  const store = await cookies();
  for (const c of store.getAll()) {
    if (c.name.startsWith("sb-")) store.delete(c.name);
  }

  revalidatePath("/", "layout");
  redirect("/login?loggedout=1");
}
