import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { roleHome, type UserRole } from "@/lib/roles";

const CUSTOMER_PREFIXES = ["/checkout", "/pesanan", "/profil", "/alamat", "/notifikasi"];
const PROTECTED_PREFIXES = ["/checkout", "/pesanan", "/profil", "/alamat", "/notifikasi", "/kurir", "/pegawai", "/admin"];

function withCookies(target: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((c) => target.cookies.set(c));
  return target;
}

export async function middleware(request: NextRequest) {
  const { response, user, supabase } = await updateSession(request);
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));

  if (!user) {
    if (isProtected) {
      const url = new URL("/login", request.url);
      url.searchParams.set("next", path);
      return withCookies(NextResponse.redirect(url), response);
    }
    return response;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    const url = new URL("/login", request.url);
    url.searchParams.set("inactive", "1");
    return withCookies(NextResponse.redirect(url), response);
  }

  const role = profile.role as UserRole;

  if ((path === "/login" || path === "/register") && user) {
    return withCookies(NextResponse.redirect(new URL(roleHome[role], request.url)), response);
  }

  if (path.startsWith("/kurir") && role !== "KURIR") {
    return withCookies(NextResponse.redirect(new URL(roleHome[role], request.url)), response);
  }
  if (path.startsWith("/pegawai") && !["PEGAWAI", "ADMIN"].includes(role)) {
    return withCookies(NextResponse.redirect(new URL(roleHome[role], request.url)), response);
  }
  if (path.startsWith("/admin") && role !== "ADMIN") {
    return withCookies(NextResponse.redirect(new URL(roleHome[role], request.url)), response);
  }
  if (CUSTOMER_PREFIXES.some((p) => path === p || path.startsWith(p + "/")) && role !== "CUSTOMER") {
    return withCookies(NextResponse.redirect(new URL(roleHome[role], request.url)), response);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico)$).*)"],
};
