import "server-only";
import { createClient } from "@/lib/supabase/server";

export type SessionProfile = {
  id: string;
  full_name: string;
  phone: string | null;
  role: "CUSTOMER" | "PEGAWAI" | "KURIR" | "ADMIN";
  is_active: boolean;
};

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, user: null, profile: null as SessionProfile | null };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, profile: (profile as SessionProfile | null) ?? null };
}

export async function getHeaderCounts(userId: string | null) {
  if (!userId) return { cartCount: 0, unread: 0 };
  const supabase = await createClient();
  const [{ count: cartCount }, { count: unread }] = await Promise.all([
    supabase.from("cart_items").select("*", { count: "exact", head: true }).eq("user_id", userId),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null),
  ]);
  return { cartCount: cartCount ?? 0, unread: unread ?? 0 };
}
