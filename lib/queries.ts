import "server-only";
import { createClient } from "@/lib/supabase/server";

export type CatalogProduct = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  price: number;
  drug_class: "BEBAS" | "BEBAS_TERBATAS" | "KERAS" | "NON_OBAT";
  requires_rx: boolean;
  unit: string;
  category_id: string;
  categories: { name: string; slug: string } | null;
  product_images: { storage_path: string; is_primary: boolean; sort_order: number }[];
};

export type StockMap = Record<string, number>;

export function imageUrl(path: string | null | undefined) {
  if (!path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${path}`;
}

export function primaryImage(p: Pick<CatalogProduct, "product_images">): string | null {
  const imgs = [...(p.product_images ?? [])].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  return imgs[0]?.storage_path ?? null;
}

export async function getStockMap(ids: string[]): Promise<StockMap> {
  if (!ids.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("v_product_stock").select("product_id, sellable_qty").in("product_id", ids);
  const map: StockMap = {};
  for (const row of data ?? []) map[row.product_id as string] = Number(row.sellable_qty ?? 0);
  return map;
}

export async function getCatalog(params: {
  q?: string;
  kategori?: string;
  golongan?: string;
  sort?: string;
  page?: number;
}) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const perPage = 12;

  if (params.sort === "populer") {
    const { data: popular } = await supabase.rpc("popular_products", { p_days: 30, p_lim: 200 });
    const ids = (popular ?? []).map((r: { product_id: string }) => r.product_id);
    let query = supabase
      .from("products")
      .select("id,sku,name,slug,price,drug_class,requires_rx,unit,category_id,categories(name,slug),product_images(storage_path,is_primary,sort_order)")
      .eq("is_active", true);
    if (params.kategori) {
      const { data: cat } = await supabase.from("categories").select("id").eq("slug", params.kategori).maybeSingle();
      if (cat) query = query.eq("category_id", cat.id);
    }
    if (params.golongan) query = query.eq("drug_class", params.golongan);
    if (params.q) query = query.or(`name.ilike.%${params.q}%,composition.ilike.%${params.q}%`);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const order = new Map<string, number>(ids.map((id: string, i: number) => [id, i] as const));
    const sorted = (data as unknown as CatalogProduct[]).sort(
      (a: CatalogProduct, b: CatalogProduct) =>
        (order.get(a.id) ?? 999999) - (order.get(b.id) ?? 999999) || a.name.localeCompare(b.name)
    );
    const total = sorted.length;
    const pageItems = sorted.slice((page - 1) * perPage, page * perPage);
    return { items: pageItems, total, page, totalPages: Math.max(1, Math.ceil(total / perPage)) };
  }

  let query = supabase
    .from("products")
    .select(
      "id,sku,name,slug,price,drug_class,requires_rx,unit,category_id,categories(name,slug),product_images(storage_path,is_primary,sort_order)",
      { count: "exact" }
    )
    .eq("is_active", true);

  if (params.kategori) {
    const { data: cat } = await supabase.from("categories").select("id").eq("slug", params.kategori).maybeSingle();
    if (cat) query = query.eq("category_id", cat.id);
  }
  if (params.golongan) query = query.eq("drug_class", params.golongan);
  if (params.q) query = query.or(`name.ilike.%${params.q}%,composition.ilike.%${params.q}%`);

  if (params.sort === "harga_asc") query = query.order("price", { ascending: true });
  else if (params.sort === "harga_desc") query = query.order("price", { ascending: false });
  else if (params.sort === "nama") query = query.order("name", { ascending: true });
  else if (params.sort === "terbaru") query = query.order("created_at", { ascending: false });
  else query = query.order("name", { ascending: true });

  const from = (page - 1) * perPage;
  query = query.range(from, from + perPage - 1);

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);
  const total = count ?? 0;
  return {
    items: (data ?? []) as unknown as CatalogProduct[],
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function getCategories() {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id,name,slug").order("name");
  return data ?? [];
}

export async function getProductBySlug(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  return data;
}

export async function getPopularProducts(days = 30, limit = 8) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("popular_products", { p_days: days, p_lim: limit });
  return (data ?? []) as { product_id: string; name: string; qty_sold: number; revenue: number | null; order_count: number | null }[];
}
