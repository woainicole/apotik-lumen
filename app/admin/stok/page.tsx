import { redirectToStaff } from "@/lib/adminRedirect";

export const dynamic = "force-dynamic";

export default async function AdminStockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectToStaff("/pegawai/stok", searchParams);
}
