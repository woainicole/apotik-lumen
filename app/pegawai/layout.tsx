import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getSession } from "@/lib/auth";

export default async function PegawaiLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/pegawai");
  if (!profile || !["PEGAWAI", "ADMIN"].includes(profile.role)) redirect("/");
  if (!profile.is_active) redirect("/login?inactive=1");

  return (
    <DashboardShell
      role={profile.role === "ADMIN" ? "ADMIN" : "PEGAWAI"}
      name={profile.full_name}
      title={profile.role === "ADMIN" ? "Panel Admin" : "Panel Pegawai"}
    >
      {children}
    </DashboardShell>
  );
}
