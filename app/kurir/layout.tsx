import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getSession } from "@/lib/auth";

export default async function KurirLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/kurir");
  if (!profile || profile.role !== "KURIR") redirect("/");
  if (!profile.is_active) redirect("/login?inactive=1");

  return (
    <DashboardShell role="KURIR" name={profile.full_name} title="Tugas Saya">
      {children}
    </DashboardShell>
  );
}
