"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adjustStockAction, receiveBatchAction } from "@/lib/actions/staff";
import { toast } from "@/components/ui/Toaster";

type Product = { id: string; name: string; sku: string; unit: string };
type Batch = { id: string; label: string; quantity: number };

export function InboundForm({ products }: { products: Product[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [batchNo, setBatchNo] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [expiry, setExpiry] = useState("");
  const [note, setNote] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await receiveBatchAction({ productId, batchNo, quantity: Number(quantity), expiryDate: expiry, note });
      if (!res.ok) return toast(res.error ?? "Gagal mencatat barang masuk.", "error");
      toast("Barang masuk tercatat.");
      setBatchNo("");
      setQuantity("10");
      setNote("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="in-product" className="field-label">Produk</label>
        <select id="in-product" className="field" value={productId} onChange={(e) => setProductId(e.target.value)} required>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="in-batch" className="field-label">Nomor batch</label>
          <input id="in-batch" className="field" value={batchNo} onChange={(e) => setBatchNo(e.target.value)} placeholder="BATCH-2026-01" required />
        </div>
        <div>
          <label htmlFor="in-qty" className="field-label">Jumlah</label>
          <input id="in-qty" type="number" min={1} className="field" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
        </div>
      </div>
      <div>
        <label htmlFor="in-expiry" className="field-label">Tanggal kedaluwarsa</label>
        <input id="in-expiry" type="date" className="field" value={expiry} onChange={(e) => setExpiry(e.target.value)} required />
      </div>
      <div>
        <label htmlFor="in-note" className="field-label">Catatan (opsional)</label>
        <input id="in-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Pemasok / faktur" />
      </div>
      <button type="submit" disabled={pending || !products.length} className="pill-btn w-full py-2.5">
        {pending ? "Menyimpan…" : "Catat Barang Masuk"}
      </button>
    </form>
  );
}

export function AdjustForm({ batches }: { batches: Batch[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [batchId, setBatchId] = useState(batches[0]?.id ?? "");
  const selected = batches.find((b) => b.id === batchId);
  const [qty, setQty] = useState(String(selected?.quantity ?? 0));
  const [reason, setReason] = useState("");

  function pick(id: string) {
    setBatchId(id);
    const b = batches.find((x) => x.id === id);
    setQty(String(b?.quantity ?? 0));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await adjustStockAction(batchId, Number(qty), reason);
      if (!res.ok) return toast(res.error ?? "Gagal koreksi stok.", "error");
      toast("Stok dikoreksi dan tercatat di ledger.");
      setReason("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="adj-batch" className="field-label">Batch</label>
        <select id="adj-batch" className="field" value={batchId} onChange={(e) => pick(e.target.value)} required>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>{b.label} · stok {b.quantity}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="adj-qty" className="field-label">Stok baru</label>
        <input id="adj-qty" type="number" min={0} className="field" value={qty} onChange={(e) => setQty(e.target.value)} required />
      </div>
      <div>
        <label htmlFor="adj-reason" className="field-label">Alasan koreksi</label>
        <input id="adj-reason" className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Rusak / hilang / salah hitung" required />
      </div>
      <button type="submit" disabled={pending || !batches.length || !reason.trim()} className="pill-ghost w-full py-2.5">
        {pending ? "Menyimpan…" : "Koreksi Stok"}
      </button>
      <p className="text-[11px] text-nav-muted">Gunakan opname untuk selisih hitung rutin. Koreksi manual untuk kasus mendesak.</p>
    </form>
  );
}
