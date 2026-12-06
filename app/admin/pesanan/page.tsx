import { redirectToStaff } from "@/lib/adminRedirect";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStaff("/pegawai/pesanan", searchParams);
}
