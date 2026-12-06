import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "@/components/staff/ProductForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Produk Baru" };

export default async function NewProductPage() {
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("id,name").order("name");

  return (
    <div className="mx-auto max-w-[900px]">
      <div className="mb-5">
        <Link href="/pegawai/produk" className="text-xs text-nav-muted underline underline-offset-2">← Daftar produk</Link>
        <h2 className="display-sm mt-1 text-2xl">Tambah produk</h2>
        <p className="text-sm text-nav-muted">Obat keras otomatis ditandai perlu resep.</p>
      </div>
      <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
        <ProductForm categories={(categories ?? []) as never} />
      </div>
    </div>
  );
}
