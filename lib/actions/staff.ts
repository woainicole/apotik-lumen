"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { mapRpcError } from "@/lib/errors";

export async function confirmTransferAction(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_transfer", { p_order_id: orderId });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/pegawai/pesanan");
  revalidatePath(`/pegawai/pesanan/${orderId}`);
  return { ok: true as const };
}

export async function reviewPrescriptionAction(orderId: string, approve: boolean, reason?: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_prescription", {
    p_order_id: orderId,
    p_approve: approve,
    p_reason: reason ?? null,
  });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/pegawai/resep");
  revalidatePath("/pegawai/pesanan");
  return { ok: true as const };
}

export async function transitionOrderAction(
  orderId: string,
  to: string,
  payload: Record<string, unknown> = {}
) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("transition_order", {
    p_order_id: orderId,
    p_to: to,
    p_payload: payload,
  });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/pegawai/pesanan");
  revalidatePath("/pegawai");
  revalidatePath("/admin");
  return { ok: true as const };
}

export async function assignCourierAction(orderId: string, courierId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_courier", { p_order_id: orderId, p_courier_id: courierId });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/pegawai/pesanan");
  return { ok: true as const };
}

const receiveSchema = z.object({
  productId: z.string().uuid(),
  batchNo: z.string().min(1, "Nomor batch wajib diisi"),
  quantity: z.coerce.number().int().positive("Jumlah harus > 0"),
  expiryDate: z.string().min(10, "Tanggal kedaluwarsa wajib diisi"),
  note: z.string().optional(),
});

export async function receiveBatchAction(input: z.infer<typeof receiveSchema>) {
  const parsed = receiveSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("receive_batch", {
    p_product_id: parsed.data.productId,
    p_batch_no: parsed.data.batchNo,
    p_quantity: parsed.data.quantity,
    p_expiry_date: parsed.data.expiryDate,
    p_note: parsed.data.note ?? null,
  });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/pegawai/stok");
  return { ok: true as const };
}

export async function adjustStockAction(batchId: string, newQty: number, reason: string) {
  if (!reason.trim()) return { ok: false as const, error: "Alasan koreksi wajib diisi." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stock", {
    p_batch_id: batchId,
    p_new_qty: newQty,
    p_reason: reason,
  });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/pegawai/stok");
  return { ok: true as const };
}
