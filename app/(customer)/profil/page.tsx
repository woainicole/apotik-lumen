import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm, PasswordForm } from "@/components/forms/ProfileForms";
import { logoutAction } from "@/lib/actions/auth";
import { Badge } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profil" };

export default async function ProfilePage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/profil");
  const supabase = await createClient();

  const [{ count: addressCount }, { count: orderCount }] = await Promise.all([
    supabase.from("addresses").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("customer_id", user.id),
  ]);

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 md:px-6 md:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-xs mb-1">Akun</div>
          <h1 className="display-xl text-[clamp(38px,7vw,56px)]">Profil</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/alamat" className="pill-ghost">Alamat</Link>
          <Link href="/pesanan" className="pill-ghost">Pesanan</Link>
          <form action={logoutAction}>
            <button type="submit" className="pill-ghost text-danger">Keluar</button>
          </form>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <div className="rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="display-sm text-lg">Data pribadi</h2>
            <Badge tone="info">{profile?.role ?? "CUSTOMER"}</Badge>
          </div>
          <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? null} />
          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-nav-line pt-4 text-sm">
            <div>
              <dt className="text-xs text-nav-muted">Email</dt>
              <dd className="truncate font-medium">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-nav-muted">Bergabung</dt>
              <dd className="font-medium">{new Date(user.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}</dd>
            </div>
            <div>
              <dt className="text-xs text-nav-muted">Pesanan</dt>
              <dd className="font-medium">{orderCount ?? 0}</dd>
            </div>
            <div>
              <dt className="text-xs text-nav-muted">Alamat</dt>
              <dd className="font-medium">{addressCount ?? 0}</dd>
            </div>
          </dl>
        </div>

        <div className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-4 text-lg">Keamanan</h2>
          <PasswordForm />
          <p className="mt-4 text-xs text-nav-muted">
            Password minimal 8 karakter. Peran akun hanya dapat diubah oleh admin.
          </p>
        </div>
      </div>
    </div>
  );
}
