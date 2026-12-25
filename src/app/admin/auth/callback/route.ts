import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const hasVerifierCookie = request.cookies
    .getAll()
    .some(({ name }) => name.endsWith("-auth-token-code-verifier"));
  if (!code) {
    console.warn("[admin-auth-callback] Missing authorization code.");
    return NextResponse.redirect(new URL("/admin/login?error=link", request.url));
  }
  const supabase = await getServerSupabaseClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    console.error("[admin-auth-callback] Code exchange failed.", {
      hasVerifierCookie,
      errorName: exchangeError.name,
      errorCode: "code" in exchangeError ? exchangeError.code : undefined,
      status: "status" in exchangeError ? exchangeError.status : undefined,
    });
    return NextResponse.redirect(new URL("/admin/login?error=link", request.url));
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/admin/login?error=not-authorized", request.url));
  }

  const { data: membership, error: membershipError } = await supabase
    .from("cms_admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError || membership?.role !== "admin") {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/admin/login?error=setup", request.url));
  }
  return NextResponse.redirect(new URL("/admin", request.url));
}
