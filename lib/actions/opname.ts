"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mapRpcError } from "@/lib/errors";

export async function createOpnameAction(scopeType: "ALL" | "CATEGORY" | "PRODUCTS", ids: string[], note?: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_opname", {
    p_scope: { type: scopeType, ids },
    p_note: note ?? null,
  });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/pegawai/opname");
  const session = data as { id: string; code: string };
  return { ok: true as const, id: session.id, code: session.code };
}

export async function saveOpnameAction(
  sessionId: string,
  items: { item_id: string; physical_qty: number | null; reason?: string; note?: string }[]
) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_opname_items", { p_session_id: sessionId, p_items: items });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath(`/pegawai/opname/${sessionId}`);
  return { ok: true as const };
}

export async function submitOpnameAction(sessionId: string, confirmDrift = false) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_opname", {
    p_session_id: sessionId,
    p_confirm_drift: confirmDrift,
  });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath(`/pegawai/opname/${sessionId}`);
  revalidatePath("/pegawai/opname");
  const s = data as { status: string };
  return { ok: true as const, status: s.status };
}

export async function approveOpnameAction(sessionId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_opname", { p_session_id: sessionId });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/admin/opname");
  revalidatePath(`/pegawai/opname/${sessionId}`);
  return { ok: true as const };
}

export async function rejectOpnameAction(sessionId: string, reason: string) {
  if (!reason.trim()) return { ok: false as const, error: "Alasan penolakan wajib diisi." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_opname", { p_session_id: sessionId, p_reason: reason });
  if (error) return { ok: false as const, error: mapRpcError(error.message) };
  revalidatePath("/admin/opname");
  revalidatePath(`/pegawai/opname/${sessionId}`);
  return { ok: true as const };
}
