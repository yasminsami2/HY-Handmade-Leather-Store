import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getAdminEmail, getSupabaseConfig } from "@/lib/supabase/config";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPage = pathname.startsWith("/admin");
  const forwardedHeaders = new Headers(request.headers);
  if (isAdminPage) forwardedHeaders.set("x-cms-admin-layout", "true");
  const forwardRequest = () => NextResponse.next({ request: { headers: forwardedHeaders } });
  if (!isAdminPage) return NextResponse.next();
  if (pathname === "/admin/login" || pathname === "/admin/auth/callback") return forwardRequest();

  const config = getSupabaseConfig();
  const adminEmail = getAdminEmail();
  if (!config || !adminEmail) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.searchParams.set("setup", "required");
    return NextResponse.redirect(url);
  }

  let response = forwardRequest();
  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates) {
        updates.forEach(({ name, value }) => request.cookies.set(name, value));
        response = forwardRequest();
        updates.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.email?.trim().toLowerCase() !== adminEmail) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
