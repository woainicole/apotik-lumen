import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getSession } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/admin");
  if (!profile || profile.role !== "ADMIN") redirect("/");
  if (!profile.is_active) redirect("/login?inactive=1");

  return (
    <DashboardShell role="ADMIN" name={profile.full_name} title="Panel Admin">
      {children}
    </DashboardShell>
  );
}
