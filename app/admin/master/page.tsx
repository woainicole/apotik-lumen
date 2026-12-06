import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/money";
import { CategoryForm, ZoneForm } from "@/components/admin/MasterForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Master Data" };

export default async function MasterPage() {
  const supabase = await createClient();
  const [{ data: categories }, { data: products }, { data: zones }] = await Promise.all([
    supabase.from("categories").select("id,name,slug").order("name"),
    supabase.from("products").select("id,category_id"),
    supabase.from("shipping_zones").select("id,district,fee,eta_minutes").order("district"),
  ]);

  const productCount: Record<string, number> = {};
  for (const p of products ?? []) productCount[p.category_id] = (productCount[p.category_id] ?? 0) + 1;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="display-sm text-lg">Kategori produk</h2>
            <Link href="/admin/produk" className="text-xs font-semibold underline underline-offset-2">Kelola produk →</Link>
          </div>
          <div className="scroll-x">
            <table className="data-table">
              <thead><tr><th>Nama</th><th>Slug</th><th>Produk</th></tr></thead>
              <tbody>
                {(categories ?? []).map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.name}</td>
                    <td className="font-mono text-xs">{c.slug}</td>
                    <td className="tabular-nums">{productCount[c.id] ?? 0}</td>
                  </tr>
                ))}
                {!categories?.length && <tr><td colSpan={3} className="py-4 text-nav-muted">Belum ada kategori.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-3 text-lg">Tambah kategori</h2>
          <CategoryForm />
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-3 text-lg">Zona ongkir</h2>
          <div className="scroll-x">
            <table className="data-table">
              <thead><tr><th>Kecamatan</th><th>Ongkir</th><th>Estimasi</th></tr></thead>
              <tbody>
                {(zones ?? []).map((z) => (
                  <tr key={z.id}>
                    <td className="font-medium">{z.district}</td>
                    <td className="tabular-nums">{formatRupiah(z.fee)}</td>
                    <td className="text-sm">{z.eta_minutes} menit</td>
                  </tr>
                ))}
                {!zones?.length && <tr><td colSpan={3} className="py-4 text-nav-muted">Belum ada zona ongkir.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-nav-muted">
            Kecamatan tanpa zona memakai ongkir default dari Pengaturan. Gratis ongkir dihitung dari subtotal.
          </p>
        </section>

        <section className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-3 text-lg">Tambah / ubah zona</h2>
          <ZoneForm zones={(zones ?? []) as never} />
        </section>
      </div>
    </div>
  );
}
