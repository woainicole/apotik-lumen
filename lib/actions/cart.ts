"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function stockOf(supabase: Awaited<ReturnType<typeof createClient>>, productId: string) {
  const { data } = await supabase.from("v_product_stock").select("sellable_qty").eq("product_id", productId).maybeSingle();
  return Number(data?.sellable_qty ?? 0);
}

export async function addToCart(productId: string, qty: number) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Masuk dulu untuk menambahkan ke keranjang." };

  const { data: product } = await supabase
    .from("products")
    .select("id,name,requires_rx,is_active")
    .eq("id", productId)
    .maybeSingle();
  if (!product || !product.is_active) return { ok: false, error: "Produk tidak tersedia." };

  const stock = await stockOf(supabase, productId);
  if (stock <= 0) return { ok: false, error: "Stok produk ini sedang habis." };

  const { data: existing } = await supabase
    .from("cart_items")
    .select("qty")
    .eq("user_id", user.id)
    .eq("product_id", productId)
    .maybeSingle();

  const nextQty = Math.min(stock, (existing?.qty ?? 0) + Math.max(1, qty));
  const { error } = await supabase
    .from("cart_items")
    .upsert({ user_id: user.id, product_id: productId, qty: nextQty }, { onConflict: "user_id,product_id" });
  if (error) return { ok: false, error: "Gagal menambahkan ke keranjang. Coba lagi." };

  revalidatePath("/keranjang");
  revalidatePath("/produk");
  return { ok: true, message: `${product.name} ditambahkan ke keranjang.` };
}

export async function updateCartQty(productId: string, qty: number) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir, silakan masuk lagi." };

  if (qty <= 0) {
    await supabase.from("cart_items").delete().eq("user_id", user.id).eq("product_id", productId);
    revalidatePath("/keranjang");
    return { ok: true };
  }

  const stock = await stockOf(supabase, productId);
  if (qty > stock) return { ok: false, error: `Stok tersedia hanya ${stock}.` };

  await supabase.from("cart_items").update({ qty }).eq("user_id", user.id).eq("product_id", productId);
  revalidatePath("/keranjang");
  return { ok: true };
}

export async function removeCartItem(productId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir." };
  await supabase.from("cart_items").delete().eq("user_id", user.id).eq("product_id", productId);
  revalidatePath("/keranjang");
  return { ok: true };
}

export async function mergeGuestCart(items: { product_id: string; qty: number }[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !Array.isArray(items)) return { ok: false };

  for (const item of items.slice(0, 50)) {
    if (!item?.product_id || !Number.isFinite(item.qty) || item.qty <= 0) continue;
    const stock = await stockOf(supabase, item.product_id);
    if (stock <= 0) continue;
    const { data: existing } = await supabase
      .from("cart_items")
      .select("qty")
      .eq("user_id", user.id)
      .eq("product_id", item.product_id)
      .maybeSingle();
    const qty = Math.min(stock, (existing?.qty ?? 0) + item.qty);
    await supabase
      .from("cart_items")
      .upsert({ user_id: user.id, product_id: item.product_id, qty }, { onConflict: "user_id,product_id" });
  }
  revalidatePath("/keranjang");
  return { ok: true };
}
