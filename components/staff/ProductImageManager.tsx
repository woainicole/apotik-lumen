"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { addProductImage, deleteProductImage, moveImage, setPrimaryImage } from "@/lib/actions/products";
import { toast } from "@/components/ui/Toaster";
import { publicImageUrl } from "@/lib/storage";

type Image = { id: string; storage_path: string; sort_order: number; is_primary: boolean };

async function compressToWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const max = 1200;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("compress"))), "image/webp", 0.85)
  );
}

export function ProductImageManager({ productId, images }: { productId: string; images: Image[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    if (images.length >= 5) return toast("Maksimal 5 foto per produk.", "error");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return toast("Format harus JPG, PNG, atau WEBP.", "error");
    }
    if (file.size > 8 * 1024 * 1024) return toast("Ukuran file maksimal 8 MB sebelum kompresi.", "error");

    setUploading(true);
    try {
      const blob = await compressToWebp(file);
      const supabase = createClient();
      const path = `${productId}/${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage.from("product-images").upload(path, blob, {
        contentType: "image/webp",
        upsert: false,
      });
      if (error) throw error;
      const res = await addProductImage(productId, path);
      if (!res.ok) throw new Error(res.error);
      toast("Foto ditambahkan.");
      router.refresh();
    } catch {
      toast("Gagal mengunggah foto.", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) toast(res.error ?? "Gagal.", "error");
      else toast(success);
      router.refresh();
    });
  }

  const sorted = [...images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="display-sm text-lg">Foto produk</h3>
          <p className="text-xs text-nav-muted">Maksimal 5 foto. Otomatis dikompres ke WebP ≤ 1200px.</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
          }}
        />
        <button
          type="button"
          className="pill-ghost"
          disabled={uploading || pending || images.length >= 5}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? "Mengunggah…" : "Tambah foto"}
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-nav-rule p-6 text-center text-sm text-nav-muted">
          Belum ada foto. Produk tetap tampil dengan placeholder.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {sorted.map((img) => (
            <div key={img.id} className="rounded-2xl bg-card-cream p-2 shadow-[inset_0_0_0_1px_#e9e6df]">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={publicImageUrl(img.storage_path) ?? ""} alt="Foto produk" className="h-full w-full object-contain p-2" />
                {img.is_primary && (
                  <span className="absolute left-2 top-2 rounded-full bg-brand-yellow px-2 py-0.5 text-[10px] font-bold uppercase">Utama</span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                {!img.is_primary && (
                  <button
                    type="button"
                    disabled={pending}
                    className="font-semibold underline underline-offset-2"
                    onClick={() => run(() => setPrimaryImage(img.id), "Foto utama diperbarui.")}
                  >
                    Utama
                  </button>
                )}
                <button type="button" disabled={pending} className="rounded px-1 hover:bg-black/5" onClick={() => run(() => moveImage(img.id, -1), "Urutan diperbarui.")} aria-label="Geser kiri">←</button>
                <button type="button" disabled={pending} className="rounded px-1 hover:bg-black/5" onClick={() => run(() => moveImage(img.id, 1), "Urutan diperbarui.")} aria-label="Geser kanan">→</button>
                <button
                  type="button"
                  disabled={pending}
                  className="ml-auto font-semibold text-danger underline underline-offset-2"
                  onClick={() => run(() => deleteProductImage(img.id), "Foto dihapus.")}
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
