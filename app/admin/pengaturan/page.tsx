import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/admin/SettingsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key,value");
  const settings: Record<string, string> = {};
  for (const row of data ?? []) settings[row.key] = row.value;

  return (
    <div className="mx-auto max-w-[900px]">
      <div className="mb-5 rounded-tile bg-brand-blue p-4 text-sm">
        Nilai di sini dibaca langsung oleh fungsi Postgres (FEFO, ongkir, batas obat keras, ambang opname).
        Perubahan berlaku untuk transaksi berikutnya.
      </div>
      <SettingsForm settings={settings} />
    </div>
  );
}
