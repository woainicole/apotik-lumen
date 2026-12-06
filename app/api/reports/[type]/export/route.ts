import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { REPORTS, isReportKey } from "@/lib/reports";
import { buildCsv, buildXlsx, canExportReport } from "@/lib/reportExport";

export const dynamic = "force-dynamic";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function defaultFrom() {
  return new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string }> }
) {
  const { type } = await params;
  if (!isReportKey(type)) {
    return NextResponse.json({ error: "Jenis laporan tidak dikenal." }, { status: 404 });
  }
  const def = REPORTS[type];
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const from = url.searchParams.get("from") || defaultFrom();
  const to = url.searchParams.get("to") || todayIso();

  const { user, profile } = await getSession();
  if (!user || !profile) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
  if (!canExportReport(profile.role, def)) {
    return NextResponse.json(
      { error: def.adminOnly ? "Laporan ini hanya untuk admin." : "Akses ditolak." },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const args = def.range ? { p_from: from, p_to: to } : undefined;
  const { data, error } = await supabase.rpc(def.rpc, args as never);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  const rows = (data ?? []) as Record<string, unknown>[];
  if (rows.length > 50000) {
    return NextResponse.json({ error: "Hasil melebihi 50.000 baris. Persempit rentang tanggal." }, { status: 413 });
  }

  await supabase.rpc("log_report_export", {
    p_type: type,
    p_format: format,
    p_from: def.range ? from : null,
    p_to: def.range ? to : null,
    p_rows: rows.length,
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `${def.code.toLowerCase()}-${type}-${stamp}.${format}`;

  if (format === "csv") {
    return new NextResponse(buildCsv(def, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const buffer = await buildXlsx(def, rows, {
    from: def.range ? from : null,
    to: def.range ? to : null,
  });
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
