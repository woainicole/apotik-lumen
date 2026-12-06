import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getStockMap } from "@/lib/queries";
import { formatRupiah } from "@/lib/money";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { ToggleProductActive } from "@/components/staff/ToggleProductActive";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manajemen Produk" };

type Product = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  price: number;
  unit: string;
  drug_class: string;
  is_active: boolean;
  categories: { name: string } | null;
};

export default async function ProductListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("products")
    .select("id,sku,name,slug,price,unit,drug_class,is_active,categories(name)")
    .order("name");
  if (sp.q) query = query.or(`name.ilike.%${sp.q}%,sku.ilike.%${sp.q}%`);
  if (sp.status === "aktif") query = query.eq("is_active", true);
  if (sp.status === "nonaktif") query = query.eq("is_active", false);

  const { data } = await query;
  const products = (data ?? []) as unknown as Product[];
  const stock = await getStockMap(products.map((p) => p.id));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <form method="get" className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px]">
            <label htmlFor="q" className="field-label">Cari produk</label>
            <input id="q" name="q" defaultValue={sp.q ?? ""} className="field" placeholder="Nama atau SKU" />
          </div>
          <div>
            <label htmlFor="status" className="field-label">Status</label>
            <select id="status" name="status" defaultValue={sp.status ?? ""} className="field min-w-[140px]">
              <option value="">Semua</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>
          <button className="pill-btn h-[46px]">Filter</button>
          <Link href="/pegawai/produk" className="pill-ghost h-[46px]">Reset</Link>
        </form>
        <Link href="/pegawai/produk/baru" className="pill-btn">+ Produk Baru</Link>
      </div>

      {products.length === 0 ? (
        <EmptyState title="Belum ada produk" description="Tambahkan produk pertama untuk mulai berjualan." action={<Link href="/pegawai/produk/baru" className="pill-btn">Tambah produk</Link>} />
      ) : (
        <div className="scroll-x rounded-tile bg-white shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <table className="data-table min-w-[880px]">
            <thead>
              <tr><th>SKU</th><th>Nama</th><th>Kategori</th><th>Golongan</th><th>Harga</th><th>Stok</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-xs">{p.sku}</td>
                  <td>
                    <Link href={`/pegawai/produk/${p.id}`} className="font-medium underline underline-offset-2">{p.name}</Link>
                    <div className="text-[11px] text-nav-muted">/ {p.unit}</div>
                  </td>
                  <td className="text-xs">{p.categories?.name ?? "—"}</td>
                  <td className="text-xs">
                    {p.drug_class === "KERAS" ? <Badge tone="dark">Keras</Badge> : p.drug_class === "NON_OBAT" ? <Badge tone="info">Non-obat</Badge> : <Badge>{p.drug_class.replace("_", " ")}</Badge>}
                  </td>
                  <td className="tabular-nums">{formatRupiah(p.price)}</td>
                  <td className="tabular-nums">{stock[p.id] ?? 0}</td>
                  <td>{p.is_active ? <Badge tone="ok">Aktif</Badge> : <Badge tone="danger">Nonaktif</Badge>}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <Link href={`/pegawai/produk/${p.id}`} className="text-xs font-semibold underline underline-offset-2">Edit</Link>
                      <ToggleProductActive id={p.id} active={p.is_active} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
