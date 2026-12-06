"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { placeOrder } from "@/lib/actions/orders";
import { toast } from "@/components/ui/Toaster";
import { formatRupiah } from "@/lib/money";
import { brand } from "@/lib/brand";
import { cn } from "@/lib/cn";

type Address = {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  street: string;
  district: string;
  city: string;
  postal_code: string;
  is_default: boolean;
};

type Zone = { district: string; fee: number; eta_minutes: number };

export function CheckoutForm({
  userId,
  addresses,
  zones,
  subtotal,
  needsRx,
  freeShippingMin,
  defaultFee,
  itemCount,
}: {
  userId: string;
  addresses: Address[];
  zones: Zone[];
  subtotal: number;
  needsRx: boolean;
  freeShippingMin: number;
  defaultFee: number;
  itemCount: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [addressId, setAddressId] = useState(addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? "");
  const [method, setMethod] = useState<"SIMULATED" | "TRANSFER" | "COD">("SIMULATED");
  const [rxPath, setRxPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedAddress = addresses.find((a) => a.id === addressId);
  const zone = zones.find((z) => z.district === selectedAddress?.district);
  const shipping = subtotal >= freeShippingMin ? 0 : zone?.fee ?? defaultFee;
  const total = subtotal + shipping;
  const rxMissing = needsRx && !rxPath;

  const paymentOptions = useMemo(
    () => [
      { value: "SIMULATED" as const, title: "Bayar Demo", desc: "Simulasi pembayaran instan. Cocok untuk demo." },
      { value: "TRANSFER" as const, title: "Transfer Manual", desc: "Unggah bukti transfer, dikonfirmasi pegawai." },
      { value: "COD" as const, title: "COD", desc: "Bayar tunai saat paket diterima." },
    ],
    []
  );

  async function uploadRx(file: File) {
    setUploadError(null);
    if (file.size > 3 * 1024 * 1024) {
      setUploadError("Ukuran resep maksimal 3 MB.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) {
      setUploadError("Format resep harus JPG, PNG, WEBP, atau PDF.");
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "bin";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("prescriptions").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      setRxPath(path);
      toast("Resep berhasil diunggah.");
    } catch {
      setUploadError("Gagal mengunggah resep. Coba lagi.");
    } finally {
      setUploading(false);
    }
  }

  function submit() {
    setFormError(null);
    const fail = (msg: string) => {
      setFormError(msg);
      toast(msg, "error");
    };
    if (!addressId) return fail("Pilih alamat pengiriman terlebih dahulu.");
    if (rxMissing) return fail("Unggah resep dokter terlebih dahulu, karena keranjang berisi obat keras.");
    if (!agree) return fail("Centang kotak pernyataan demo di atas untuk melanjutkan.");

    startTransition(async () => {
      const res = await placeOrder({ addressId, paymentMethod: method, rxPath });
      if (!res.ok) {
        fail(res.error);
        return;
      }
      toast(`Pesanan ${res.code} dibuat.`);
      router.push(`/pesanan/${res.id}?baru=1`);
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-5">
        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="display-sm text-lg">1. Alamat pengiriman</h2>
            <Link href="/alamat" className="text-xs font-semibold underline underline-offset-2">Kelola alamat</Link>
          </div>
          {addresses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-nav-rule p-5 text-sm">
              Belum ada alamat.{" "}
              <Link href="/alamat" className="font-semibold underline">Tambah alamat</Link> terlebih dahulu.
            </div>
          ) : (
            <div className="space-y-2">
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition",
                    addressId === a.id ? "border-ink bg-brand-yellow/20" : "border-nav-rule hover:bg-black/[0.02]"
                  )}
                >
                  <input
                    type="radio"
                    name="address"
                    value={a.id}
                    checked={addressId === a.id}
                    onChange={() => setAddressId(a.id)}
                    className="mt-1 accent-black"
                  />
                  <span className="text-sm">
                    <span className="font-semibold">{a.label} · {a.recipient}</span>
                    {a.is_default && <span className="ml-2 rounded-full bg-black/10 px-2 py-0.5 text-[10px] font-bold uppercase">Utama</span>}
                    <span className="mt-1 block text-nav-muted">
                      {a.street}, {a.district}, {a.city} {a.postal_code}
                    </span>
                    <span className="block text-xs text-nav-muted">{a.phone}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-3 text-lg">2. Resep dokter</h2>
          {needsRx ? (
            <>
              <p className="mb-3 text-sm text-nav-muted">
                Keranjang berisi obat keras. Unggah foto atau PDF resep dokter (maks. 3 MB).
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadRx(f);
                }}
              />
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="pill-ghost">
                  {uploading ? "Mengunggah…" : rxPath ? "Ganti resep" : "Pilih file resep"}
                </button>
                {rxPath && <span className="text-xs font-semibold text-ok">✓ Resep terunggah</span>}
              </div>
              {uploadError && <p className="mt-2 text-xs text-danger">{uploadError}</p>}
            </>
          ) : (
            <p className="text-sm text-nav-muted">Tidak ada obat keras di keranjang — resep tidak diperlukan.</p>
          )}
        </section>

        <section className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-3 text-lg">3. Metode pembayaran</h2>
          <div className="space-y-2">
            {paymentOptions.map((o) => (
              <label
                key={o.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition",
                  method === o.value ? "border-ink bg-brand-blue/25" : "border-nav-rule hover:bg-black/[0.02]"
                )}
              >
                <input
                  type="radio"
                  name="payment"
                  value={o.value}
                  checked={method === o.value}
                  onChange={() => setMethod(o.value)}
                  className="mt-1 accent-black"
                />
                <span className="text-sm">
                  <span className="font-semibold">{o.title}</span>
                  <span className="block text-nav-muted">{o.desc}</span>
                </span>
              </label>
            ))}
          </div>
          {method === "TRANSFER" && (
            <p className="mt-3 rounded-2xl bg-black/5 p-3 text-xs">
              Rekening tujuan: <strong>{brand.bank.name} {brand.bank.account}</strong> a.n. {brand.bank.holder}.
              Setelah pesanan dibuat, unggah bukti transfer di halaman pesanan.
            </p>
          )}
        </section>

        <label className="flex items-start gap-3 rounded-tile bg-brand-yellow p-4 text-sm">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-black" />
          <span>
            Saya memahami ini adalah <strong>demo akademik</strong>, bukan apotik sungguhan, dan tidak ada
            transaksi uang nyata. {brand.disclaimer}
          </span>
        </label>
      </div>

      <aside className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)] lg:sticky lg:top-28">
        <h2 className="display-sm text-lg">Ringkasan pesanan</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-nav-muted">Subtotal ({itemCount} produk)</dt>
            <dd className="tabular-nums">{formatRupiah(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-nav-muted">Ongkir {zone ? `(${zone.district})` : ""}</dt>
            <dd className="tabular-nums">{shipping === 0 ? "Gratis" : formatRupiah(shipping)}</dd>
          </div>
          {zone && <p className="text-[11px] text-nav-muted">Estimasi tiba ± {zone.eta_minutes} menit setelah dikirim.</p>}
        </dl>
        <div className="mt-4 flex justify-between border-t border-nav-line pt-3">
          <span className="font-semibold">Total</span>
          <span className="display-sm text-xl">{formatRupiah(total)}</span>
        </div>
        {formError && (
          <div role="alert" className="mt-4 rounded-2xl bg-[#fbe0da] px-4 py-3 text-sm text-[#8c2b1a]">
            {formError}
          </div>
        )}
        <button onClick={submit} disabled={pending || uploading} className="pill-btn mt-5 w-full py-3">
          {pending ? "Membuat pesanan…" : "Buat Pesanan"}
        </button>
        <p className="mt-3 text-center text-[11px] text-nav-muted">
          Stok langsung disisihkan untuk Anda begitu pesanan dibuat.
        </p>
      </aside>
    </div>
  );
}
