import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function AdminNewProductPage() {
  redirect("/pegawai/produk/baru");
}
