"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const addressSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  label: z.string().min(1, "Label wajib diisi"),
  recipient: z.string().min(2, "Nama penerima wajib diisi"),
  phone: z.string().min(8, "Nomor telepon minimal 8 digit"),
  street: z.string().min(5, "Alamat minimal 5 karakter"),
  district: z.string().min(1, "Pilih kecamatan"),
  city: z.string().min(2, "Kota wajib diisi"),
  postal_code: z.string().min(4, "Kode pos wajib diisi"),
  notes: z.string().optional(),
  is_default: z.string().optional(),
});

export type AddressState = { error?: string; ok?: boolean; fields?: Record<string, string> };

export async function saveAddress(_prev: AddressState, formData: FormData): Promise<AddressState> {
  const raw = {
    id: String(formData.get("id") ?? ""),
    label: String(formData.get("label") ?? ""),
    recipient: String(formData.get("recipient") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    street: String(formData.get("street") ?? ""),
    district: String(formData.get("district") ?? ""),
    city: String(formData.get("city") ?? ""),
    postal_code: String(formData.get("postal_code") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    is_default: formData.get("is_default") ? "on" : "",
  };
  const parsed = addressSchema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] = i.message;
    return { error: "Periksa kembali alamat Anda.", fields };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir, silakan masuk lagi." };

  const isDefault = parsed.data.is_default === "on";
  if (isDefault) {
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
  }

  const payload = {
    user_id: user.id,
    label: parsed.data.label,
    recipient: parsed.data.recipient,
    phone: parsed.data.phone,
    street: parsed.data.street,
    district: parsed.data.district,
    city: parsed.data.city,
    postal_code: parsed.data.postal_code,
    notes: parsed.data.notes || null,
    is_default: isDefault,
  };

  if (parsed.data.id) {
    const { error } = await supabase.from("addresses").update(payload).eq("id", parsed.data.id).eq("user_id", user.id);
    if (error) return { error: "Gagal menyimpan alamat." };
  } else {
    const { count } = await supabase.from("addresses").select("*", { count: "exact", head: true }).eq("user_id", user.id);
    if ((count ?? 0) >= 8) return { error: "Maksimal 8 alamat per akun." };
    const { error } = await supabase.from("addresses").insert(payload);
    if (error) return { error: "Gagal menyimpan alamat." };
  }

  revalidatePath("/alamat");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function deleteAddress(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sesi berakhir." };
  const { error } = await supabase.from("addresses").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false as const, error: "Gagal menghapus alamat." };
  revalidatePath("/alamat");
  return { ok: true as const };
}

export async function setDefaultAddress(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sesi berakhir." };
  await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
  const { error } = await supabase.from("addresses").update({ is_default: true }).eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false as const, error: "Gagal mengubah alamat utama." };
  revalidatePath("/alamat");
  return { ok: true as const };
}
