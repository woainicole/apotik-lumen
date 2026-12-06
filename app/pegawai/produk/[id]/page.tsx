import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "@/components/staff/ProductForm";
import { ProductImageManager } from "@/components/staff/ProductImageManager";

export const dynamic = "force-dynamic";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: product }, { data: categories }, { data: images }, { data: batches }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id,name").order("name"),
    supabase.from("product_images").select("id,storage_path,sort_order,is_primary").eq("product_id", id),
    supabase.from("stock_batches").select("id,batch_no,quantity,expiry_date").eq("product_id", id).order("expiry_date"),
  ]);

  if (!product) notFound();

  return (
    <div className="mx-auto max-w-[980px] space-y-5">
      <div>
        <Link href="/pegawai/produk" className="text-xs text-nav-muted underline underline-offset-2">← Daftar produk</Link>
        <h2 className="display-sm mt-1 text-2xl">{product.name}</h2>
        <p className="text-sm text-nav-muted">SKU {product.sku} · slug /{product.slug}</p>
      </div>

      <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <ProductForm categories={(categories ?? []) as never} product={product as never} />
      </div>

      <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <ProductImageManager productId={id} images={(images ?? []) as never} />
      </div>

      <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <h3 className="display-sm mb-3 text-lg">Batch stok</h3>
        {(batches ?? []).length === 0 ? (
          <p className="text-sm text-nav-muted">Belum ada batch. Tambahkan lewat menu Stok.</p>
        ) : (
          <div className="scroll-x">
            <table className="data-table">
              <thead><tr><th>Batch</th><th>Qty</th><th>Kedaluwarsa</th></tr></thead>
              <tbody>
                {(batches ?? []).map((b) => (
                  <tr key={b.id}>
                    <td className="font-mono text-xs">{b.batch_no}</td>
                    <td className="tabular-nums">{b.quantity}</td>
                    <td className="text-xs">{b.expiry_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
