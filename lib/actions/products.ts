"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ProductState = { error?: string; fields?: Record<string, string> };

const productSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  sku: z.string().min(3, "SKU minimal 3 karakter"),
  name: z.string().min(3, "Nama minimal 3 karakter"),
  description: z.string().min(10, "Deskripsi minimal 10 karakter"),
  composition: z.string().optional(),
  dosage: z.string().optional(),
  warning: z.string().optional(),
  manufacturer: z.string().optional(),
  drug_class: z.enum(["BEBAS", "BEBAS_TERBATAS", "KERAS", "NON_OBAT"]),
  price: z.coerce.number().int().nonnegative("Harga tidak boleh negatif"),
  cost_price: z.coerce.number().int().nonnegative().optional(),
  unit: z.string().min(1, "Satuan wajib diisi"),
  reorder_level: z.coerce.number().int().nonnegative(),
  category_id: z.string().uuid("Pilih kategori"),
  is_active: z.string().optional(),
});

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

export async function saveProduct(_prev: ProductState, formData: FormData): Promise<ProductState> {
  const parsed = productSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    sku: String(formData.get("sku") ?? ""),
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    composition: String(formData.get("composition") ?? ""),
    dosage: String(formData.get("dosage") ?? ""),
    warning: String(formData.get("warning") ?? ""),
    manufacturer: String(formData.get("manufacturer") ?? ""),
    drug_class: String(formData.get("drug_class") ?? ""),
    price: String(formData.get("price") ?? "0"),
    cost_price: String(formData.get("cost_price") ?? "0"),
    unit: String(formData.get("unit") ?? ""),
    reorder_level: String(formData.get("reorder_level") ?? "10"),
    category_id: String(formData.get("category_id") ?? ""),
    is_active: formData.get("is_active") ? "on" : "",
  });

  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] = i.message;
    return { error: "Periksa kembali data produk.", fields };
  }

  const supabase = await createClient();
  const d = parsed.data;
  let slug = slugify(d.name);
  const { data: slugExists } = await supabase.from("products").select("id").eq("slug", slug).maybeSingle();
  if (slugExists && slugExists.id !== d.id) slug = `${slug}-${Date.now().toString().slice(-4)}`;

  const payload = {
    sku: d.sku,
    name: d.name,
    slug,
    description: d.description,
    composition: d.composition || null,
    dosage: d.dosage || null,
    warning: d.warning || null,
    manufacturer: d.manufacturer || null,
    drug_class: d.drug_class,
    requires_rx: d.drug_class === "KERAS",
    price: d.price,
    cost_price: d.cost_price && d.cost_price > 0 ? d.cost_price : null,
    unit: d.unit,
    reorder_level: d.reorder_level,
    category_id: d.category_id,
    is_active: d.is_active === "on",
  };

  if (d.id) {
    const { error } = await supabase.from("products").update(payload).eq("id", d.id);
    if (error) return { error: `Gagal menyimpan: ${error.message}` };
  } else {
    const { error } = await supabase.from("products").insert(payload);
    if (error) return { error: `Gagal menyimpan: ${error.message}` };
  }

  revalidatePath("/pegawai/produk");
  revalidatePath("/produk");
  redirect("/pegawai/produk");
}

export async function toggleProductActive(id: string, active: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/pegawai/produk");
  revalidatePath("/produk");
  return { ok: true as const };
}

export async function addProductImage(productId: string, storagePath: string) {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("product_images")
    .select("id,is_primary,sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false });
  const count = existing?.length ?? 0;
  if (count >= 5) return { ok: false as const, error: "Maksimal 5 foto per produk." };
  const { error } = await supabase.from("product_images").insert({
    product_id: productId,
    storage_path: storagePath,
    sort_order: count,
    is_primary: count === 0,
  });
  if (error) return { ok: false as const, error: "Gagal menyimpan foto." };
  revalidatePath(`/pegawai/produk/${productId}`);
  revalidatePath("/produk");
  return { ok: true as const };
}

export async function deleteProductImage(imageId: string) {
  const supabase = await createClient();
  const { data: img } = await supabase
    .from("product_images")
    .select("id,product_id,storage_path,is_primary")
    .eq("id", imageId)
    .maybeSingle();
  if (!img) return { ok: false as const, error: "Foto tidak ditemukan." };

  await supabase.storage.from("product-images").remove([img.storage_path]);
  const { error } = await supabase.from("product_images").delete().eq("id", imageId);
  if (error) return { ok: false as const, error: "Gagal menghapus foto." };

  if (img.is_primary) {
    const { data: next } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", img.product_id)
      .order("sort_order")
      .limit(1)
      .maybeSingle();
    if (next) await supabase.from("product_images").update({ is_primary: true }).eq("id", next.id);
  }

  revalidatePath(`/pegawai/produk/${img.product_id}`);
  revalidatePath("/produk");
  return { ok: true as const };
}

export async function setPrimaryImage(imageId: string) {
  const supabase = await createClient();
  const { data: img } = await supabase.from("product_images").select("id,product_id").eq("id", imageId).maybeSingle();
  if (!img) return { ok: false as const, error: "Foto tidak ditemukan." };
  await supabase.from("product_images").update({ is_primary: false }).eq("product_id", img.product_id);
  const { error } = await supabase.from("product_images").update({ is_primary: true }).eq("id", imageId);
  if (error) return { ok: false as const, error: "Gagal mengubah foto utama." };
  revalidatePath(`/pegawai/produk/${img.product_id}`);
  revalidatePath("/produk");
  return { ok: true as const };
}

export async function moveImage(imageId: string, direction: -1 | 1) {
  const supabase = await createClient();
  const { data: img } = await supabase
    .from("product_images")
    .select("id,product_id,sort_order")
    .eq("id", imageId)
    .maybeSingle();
  if (!img) return { ok: false as const, error: "Foto tidak ditemukan." };

  const { data: siblings } = await supabase
    .from("product_images")
    .select("id,sort_order")
    .eq("product_id", img.product_id)
    .order("sort_order");
  const idx = (siblings ?? []).findIndex((s) => s.id === imageId);
  const swap = (siblings ?? [])[idx + direction];
  if (!swap) return { ok: true as const };

  await supabase.from("product_images").update({ sort_order: swap.sort_order }).eq("id", img.id);
  await supabase.from("product_images").update({ sort_order: img.sort_order }).eq("id", swap.id);
  revalidatePath(`/pegawai/produk/${img.product_id}`);
  return { ok: true as const };
}
