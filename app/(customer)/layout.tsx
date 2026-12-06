import { SiteHeader } from "@/components/layout/SiteHeader";
import { Footer } from "@/components/layout/Footer";
import { getHeaderCounts, getSession } from "@/lib/auth";
import { Toaster } from "@/components/ui/Toaster";
import { GuestCartMerge } from "@/components/domain/GuestCartMerge";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getSession();
  const { cartCount, unread } = await getHeaderCounts(user?.id ?? null);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader profile={profile} cartCount={cartCount} unread={unread} />
      <main id="konten" className="flex-1">{children}</main>
      <Footer />
      <Toaster />
      {user && <GuestCartMerge userId={user.id} />}
    </div>
  );
}
