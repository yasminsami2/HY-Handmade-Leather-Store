import { NextResponse, type NextRequest } from "next/server";
import { getAdminEmail } from "@/lib/supabase/config";
import { getServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/admin/login?error=link", request.url));
  const supabase = await getServerSupabaseClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return NextResponse.redirect(new URL("/admin/login?error=link", request.url));

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || user?.email?.trim().toLowerCase() !== getAdminEmail()) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/admin/login?error=not-authorized", request.url));
  }

  const { data: claimed, error: claimError } = await supabase.rpc("claim_cms_admin");
  if (claimError || !claimed) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/admin/login?error=setup", request.url));
  }
  return NextResponse.redirect(new URL("/admin", request.url));
}
