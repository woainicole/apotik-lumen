import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AddressForm } from "@/components/forms/AddressForm";
import { AddressActions } from "@/components/domain/AddressActions";
import { EmptyState } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";
export const metadata = { title: "Alamat" };

export default async function AddressPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/alamat");
  const sp = await searchParams;
  const supabase = await createClient();

  const [{ data: addresses }, { data: zones }] = await Promise.all([
    supabase.from("addresses").select("*").eq("user_id", user.id).order("is_default", { ascending: false }).order("label"),
    supabase.from("shipping_zones").select("district,fee,eta_minutes").order("district"),
  ]);

  const editing = sp.edit ? (addresses ?? []).find((a) => a.id === sp.edit) : null;

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 md:px-6 md:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-xs mb-1">Akun</div>
          <h1 className="display-xl text-[clamp(38px,7vw,56px)]">Alamat</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/profil" className="pill-ghost">Profil</Link>
          <Link href="/checkout" className="pill-ghost">Checkout</Link>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h2 className="display-sm mb-3 text-lg">Alamat tersimpan</h2>
          {(addresses ?? []).length === 0 ? (
            <EmptyState title="Belum ada alamat" description="Tambahkan alamat agar bisa checkout dan menghitung ongkir." />
          ) : (
            <div className="space-y-3">
              {(addresses ?? []).map((a) => (
                <div key={a.id} className="rounded-tile bg-white p-4 shadow-[inset_0_0_0_1px_var(--nav-line)]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{a.label}</span>
                        {a.is_default && <span className="rounded-full bg-brand-yellow px-2 py-0.5 text-[10px] font-bold uppercase">Utama</span>}
                      </div>
                      <p className="mt-1 text-sm">{a.recipient} · {a.phone}</p>
                      <p className="text-sm text-nav-muted">{a.street}, {a.district}, {a.city} {a.postal_code}</p>
                      {a.notes && <p className="mt-1 text-xs text-nav-muted">Catatan: {a.notes}</p>}
                    </div>
                    <Link href={`/alamat?edit=${a.id}`} className="text-xs font-semibold underline underline-offset-2">Edit</Link>
                  </div>
                  <div className="mt-3 border-t border-nav-line pt-3">
                    <AddressActions id={a.id} isDefault={a.is_default} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="h-fit rounded-tile bg-white p-5 shadow-[inset_0_0_0_1px_var(--nav-line)]">
          <h2 className="display-sm mb-4 text-lg">{editing ? "Edit alamat" : "Tambah alamat"}</h2>
          <AddressForm zones={(zones ?? []) as never} address={editing as never} />
        </div>
      </div>
    </div>
  );
}
