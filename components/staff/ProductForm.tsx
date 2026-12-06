"use client";

import { useActionState } from "react";
import { saveProduct, type ProductState } from "@/lib/actions/products";

const initial: ProductState = {};

type Product = {
  id: string;
  sku: string;
  name: string;
  description: string;
  composition: string | null;
  dosage: string | null;
  warning: string | null;
  manufacturer: string | null;
  drug_class: string;
  price: number;
  cost_price: number | null;
  unit: string;
  reorder_level: number;
  category_id: string;
  is_active: boolean;
};

export function ProductForm({
  categories,
  product,
}: {
  categories: { id: string; name: string }[];
  product?: Product | null;
}) {
  const [state, action, pending] = useActionState(saveProduct, initial);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      {state.error && (
        <div role="alert" className="rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">{state.error}</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sku" className="field-label">SKU</label>
          <input id="sku" name="sku" defaultValue={product?.sku ?? ""} className="field" required />
          {state.fields?.sku && <p className="mt-1 text-xs text-danger">{state.fields.sku}</p>}
        </div>
        <div>
          <label htmlFor="name" className="field-label">Nama produk</label>
          <input id="name" name="name" defaultValue={product?.name ?? ""} className="field" required />
          {state.fields?.name && <p className="mt-1 text-xs text-danger">{state.fields.name}</p>}
        </div>
        <div>
          <label htmlFor="category_id" className="field-label">Kategori</label>
          <select id="category_id" name="category_id" defaultValue={product?.category_id ?? ""} className="field" required>
            <option value="">Pilih kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {state.fields?.category_id && <p className="mt-1 text-xs text-danger">{state.fields.category_id}</p>}
        </div>
        <div>
          <label htmlFor="drug_class" className="field-label">Golongan</label>
          <select id="drug_class" name="drug_class" defaultValue={product?.drug_class ?? "BEBAS"} className="field" required>
            <option value="BEBAS">Obat Bebas</option>
            <option value="BEBAS_TERBATAS">Obat Bebas Terbatas</option>
            <option value="KERAS">Obat Keras (resep)</option>
            <option value="NON_OBAT">Non-obat</option>
          </select>
        </div>
        <div>
          <label htmlFor="price" className="field-label">Harga jual (Rp)</label>
          <input id="price" name="price" type="number" min={0} defaultValue={product?.price ?? 0} className="field" required />
          {state.fields?.price && <p className="mt-1 text-xs text-danger">{state.fields.price}</p>}
        </div>
        <div>
          <label htmlFor="cost_price" className="field-label">Harga modal (Rp, opsional)</label>
          <input id="cost_price" name="cost_price" type="number" min={0} defaultValue={product?.cost_price ?? 0} className="field" />
        </div>
        <div>
          <label htmlFor="unit" className="field-label">Satuan</label>
          <input id="unit" name="unit" defaultValue={product?.unit ?? "strip"} className="field" required />
          {state.fields?.unit && <p className="mt-1 text-xs text-danger">{state.fields.unit}</p>}
        </div>
        <div>
          <label htmlFor="reorder_level" className="field-label">Batas reorder</label>
          <input id="reorder_level" name="reorder_level" type="number" min={0} defaultValue={product?.reorder_level ?? 10} className="field" />
        </div>
      </div>

      <div>
        <label htmlFor="description" className="field-label">Deskripsi</label>
        <textarea id="description" name="description" defaultValue={product?.description ?? ""} className="field min-h-[90px]" required />
        {state.fields?.description && <p className="mt-1 text-xs text-danger">{state.fields.description}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="composition" className="field-label">Komposisi</label>
          <input id="composition" name="composition" defaultValue={product?.composition ?? ""} className="field" />
        </div>
        <div>
          <label htmlFor="dosage" className="field-label">Aturan pakai</label>
          <input id="dosage" name="dosage" defaultValue={product?.dosage ?? ""} className="field" />
        </div>
        <div>
          <label htmlFor="warning" className="field-label">Peringatan</label>
          <input id="warning" name="warning" defaultValue={product?.warning ?? ""} className="field" />
        </div>
        <div>
          <label htmlFor="manufacturer" className="field-label">Produsen</label>
          <input id="manufacturer" name="manufacturer" defaultValue={product?.manufacturer ?? ""} className="field" />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={product?.is_active ?? true} className="accent-black" />
        Produk aktif dan tampil di katalog
      </label>

      <button type="submit" disabled={pending} className="pill-btn">
        {pending ? "Menyimpan…" : product ? "Simpan perubahan" : "Tambah produk"}
      </button>
    </form>
  );
}
