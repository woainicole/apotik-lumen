"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { mapRpcError } from "@/lib/errors";

const mapError = mapRpcError;

const placeOrderSchema = z.object({
  addressId: z.string().uuid("Pilih alamat pengiriman"),
  paymentMethod: z.enum(["SIMULATED", "COD", "TRANSFER"]),
  rxPath: z.string().nullable().optional(),
});

export async function placeOrder(input: z.infer<typeof placeOrderSchema>) {
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Data tidak valid" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_order", {
    p_address_id: parsed.data.addressId,
    p_payment_method: parsed.data.paymentMethod,
    p_rx_path: parsed.data.rxPath ?? null,
  });

  if (error) return { ok: false as const, error: mapError(error.message) };

  revalidatePath("/keranjang");
  revalidatePath("/pesanan");
  const result = data as { id: string; code: string; total: number };
  return { ok: true as const, id: result.id, code: result.code };
}

export async function cancelOrder(orderId: string, reason?: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("transition_order", {
    p_order_id: orderId,
    p_to: "CANCELLED",
    p_payload: { reason: reason || "Dibatalkan oleh customer" },
  });
  if (error) return { ok: false as const, error: mapError(error.message) };
  revalidatePath(`/pesanan/${orderId}`);
  revalidatePath("/pesanan");
  return { ok: true as const };
}

export async function paySimulated(orderId: string, success: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_simulated", { p_order_id: orderId, p_success: success });
  if (error) return { ok: false as const, error: mapError(error.message) };
  revalidatePath(`/pesanan/${orderId}`);
  return { ok: true as const };
}

export async function submitTransferProof(orderId: string, path: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_transfer_proof", { p_order_id: orderId, p_path: path });
  if (error) return { ok: false as const, error: mapError(error.message) };
  revalidatePath(`/pesanan/${orderId}`);
  return { ok: true as const };
}

export async function reuploadPrescription(orderId: string, path: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reupload_prescription", { p_order_id: orderId, p_path: path });
  if (error) return { ok: false as const, error: mapError(error.message) };
  revalidatePath(`/pesanan/${orderId}`);
  return { ok: true as const };
}

export async function markNotificationsRead() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const };
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  revalidatePath("/notifikasi");
  return { ok: true as const };
}
