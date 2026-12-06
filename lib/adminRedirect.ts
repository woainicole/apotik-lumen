import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>> | Record<string, string | string[] | undefined>;

/**
 * Admin memakai layar operasional yang sama dengan pegawai.
 * Alihkan sambil mempertahankan filter agar URL admin tetap bisa di-bookmark.
 */
export async function redirectToStaff(path: string, searchParams?: SearchParams): Promise<never> {
  const sp = searchParams ? await searchParams : {};
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === "string" && value) qs.set(key, value);
  }
  const query = qs.toString();
  redirect(query ? `${path}?${query}` : path);
}
