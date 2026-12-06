"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapRpcError } from "@/lib/errors";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir." as const, supabase, user: null };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "ADMIN") return { error: "Hanya admin yang boleh melakukan aksi ini." as const, supabase, user: null };
  return { error: null, supabase, user };
}

const staffSchema = z.object({
  full_name: z.string().min(3, "Nama minimal 3 karakter"),
  email: z.string().email("Email tidak valid"),
  phone: z.string().optional(),
  password: z.string().min(8, "Password minimal 8 karakter"),
  role: z.enum(["PEGAWAI", "KURIR", "ADMIN"]),
});

export type AdminState = { error?: string; message?: string; fields?: Record<string, string> };

export async function createStaffAction(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const parsed = staffSchema.safeParse({
    full_name: String(formData.get("full_name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    password: String(formData.get("password") ?? ""),
    role: String(formData.get("role") ?? "PEGAWAI"),
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] = i.message;
    return { error: "Periksa kembali data akun.", fields };
  }

  const ctx = await requireAdmin();
  if (ctx.error) return { error: ctx.error };

  const admin = createAdminClient();
  const { data: created, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.full_name, phone: parsed.data.phone || null },
  });
  if (error || !created.user) return { error: error?.message ?? "Gagal membuat akun." };

  await admin
    .from("profiles")
    .update({ role: parsed.data.role, full_name: parsed.data.full_name, phone: parsed.data.phone || null })
    .eq("id", created.user.id);

  await admin.from("audit_logs").insert({
    actor_id: ctx.user!.id,
    actor_role: "ADMIN",
    action: "ADMIN_CREATE_STAFF",
    entity: "profiles",
    entity_id: created.user.id,
    meta: { role: parsed.data.role, email: parsed.data.email },
  });

  revalidatePath("/admin/pengguna");
  return { message: `Akun ${parsed.data.email} dibuat sebagai ${parsed.data.role}.` };
}

export async function setRoleAction(userId: string, role: string) {
  const ctx = await requireAdmin();
  if (ctx.error) return { ok: false as const, error: ctx.error };
  const { error } = await ctx.supabase.rpc("admin_set_role", { p_user_id: userId, p_role: role });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/admin/pengguna");
  return { ok: true as const };
}

export async function setActiveAction(userId: string, active: boolean) {
  const ctx = await requireAdmin();
  if (ctx.error) return { ok: false as const, error: ctx.error };
  const { error } = await ctx.supabase.rpc("admin_set_active", { p_user_id: userId, p_active: active });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/admin/pengguna");
  return { ok: true as const };
}

export async function resetPasswordAction(userId: string, password: string) {
  const ctx = await requireAdmin();
  if (ctx.error) return { ok: false as const, error: ctx.error };
  if (password.length < 8) return { ok: false as const, error: "Password minimal 8 karakter." };
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) return { ok: false as const, error: error.message };
  await admin.from("audit_logs").insert({
    actor_id: ctx.user!.id,
    actor_role: "ADMIN",
    action: "ADMIN_RESET_PASSWORD",
    entity: "profiles",
    entity_id: userId,
    meta: {},
  });
  return { ok: true as const };
}

export async function saveCategoryAction(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Nama kategori minimal 2 karakter." };
  const ctx = await requireAdmin();
  if (ctx.error) return { error: ctx.error };

  const slug = name.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
  const { data, error } = await ctx.supabase.from("categories").insert({ name, slug }).select("id").single();
  if (error) return { error: error.message.includes("duplicate") ? "Kategori sudah ada." : error.message };
  await ctx.supabase.rpc("audit_master_change", {
    p_action: "CATEGORY_CREATE",
    p_entity: "categories",
    p_entity_id: data.id,
    p_meta: { name, slug },
  });
  revalidatePath("/admin/master");
  return { message: "Kategori ditambahkan." };
}

export async function saveZoneAction(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const district = String(formData.get("district") ?? "").trim();
  const fee = Number(formData.get("fee") ?? 0);
  const eta = Number(formData.get("eta_minutes") ?? 0);
  if (!district) return { error: "Nama kecamatan wajib diisi." };
  if (!Number.isFinite(fee) || fee < 0) return { error: "Ongkir tidak valid." };
  const ctx = await requireAdmin();
  if (ctx.error) return { error: ctx.error };

  const { data, error } = await ctx.supabase
    .from("shipping_zones")
    .upsert({ district, fee, eta_minutes: eta }, { onConflict: "district" })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await ctx.supabase.rpc("audit_master_change", {
    p_action: "ZONE_UPSERT",
    p_entity: "shipping_zones",
    p_entity_id: data.id,
    p_meta: { district, fee, eta },
  });
  revalidatePath("/admin/master");
  return { message: "Zona ongkir disimpan." };
}

export async function saveSettingsAction(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const ctx = await requireAdmin();
  if (ctx.error) return { error: ctx.error };
  const keys = [
    "store_name",
    "store_address",
    "store_phone",
    "free_shipping_min",
    "default_shipping_fee",
    "safe_expiry_days",
    "near_expiry_days",
    "max_qty_keras",
    "opname_approval_threshold",
    "popular_window_days",
    "dummy_bank_account",
  ];
  for (const key of keys) {
    const value = formData.get(key);
    if (value !== null) {
      const { error } = await ctx.supabase.from("settings").upsert({ key, value: String(value) });
      if (error) return { error: `Gagal menyimpan ${key}: ${error.message}` };
    }
  }
  await ctx.supabase.rpc("audit_master_change", {
    p_action: "SETTINGS_UPDATE",
    p_entity: "settings",
    p_entity_id: null,
    p_meta: { keys },
  });
  revalidatePath("/admin/pengaturan");
  return { message: "Pengaturan disimpan." };
}

export async function overrideStatusAction(orderId: string, to: string, reason: string) {
  const ctx = await requireAdmin();
  if (ctx.error) return { ok: false as const, error: ctx.error };
  if (!reason.trim()) return { ok: false as const, error: "Alasan override wajib diisi." };
  const { error } = await ctx.supabase.rpc("transition_order", {
    p_order_id: orderId,
    p_to: to,
    p_payload: { override_reason: reason, note: `Override admin: ${reason}` },
  });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/admin/pesanan");
  revalidatePath("/pegawai/pesanan");
  return { ok: true as const };
}
