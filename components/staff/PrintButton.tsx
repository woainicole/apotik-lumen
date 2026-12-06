"use client";

export function PrintButton({ label = "Cetak / Simpan PDF" }: { label?: string }) {
  return (
    <button type="button" className="pill-ghost" onClick={() => window.print()}>
      {label}
    </button>
  );
}
