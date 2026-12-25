import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { getServerSupabaseClient } from "@/lib/supabase/server";

function safeCode(value: unknown) {
  return typeof value === "string" && /^[a-z0-9_]{1,64}$/i.test(value) ? value : "unknown";
}

function safeStatus(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 100 && value <= 599 ? value : null;
}

export async function POST(request: Request) {
  if (!getSupabaseConfig()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter your account email and password." }, { status: 400 });
  }

  const credentials = body && typeof body === "object"
    ? body as { email?: unknown; password?: unknown }
    : {};
  const email = typeof credentials.email === "string" ? credentials.email.trim().toLowerCase() : "";
  const password = typeof credentials.password === "string" ? credentials.password : "";
  if (!email || !password) {
    return NextResponse.json({ error: "Enter your account email and password." }, { status: 400 });
  }

  const supabase = await getServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    console.warn("[admin-auth-password] Supabase Auth rejected password sign-in.", {
      errorCode: safeCode(error && "code" in error ? error.code : undefined),
      httpStatus: safeStatus(error && "status" in error ? error.status : undefined),
    });
    return NextResponse.json({ error: "The email or password was not accepted." }, { status: 401 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("cms_admin_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (membershipError) {
    console.warn("[admin-auth-password] Password authentication succeeded; admin role query failed.", {
      errorCode: safeCode(membershipError.code),
    });
    await supabase.auth.signOut();
    return NextResponse.json({ error: "Admin access could not be verified. Please try again later." }, { status: 503 });
  }
  if (membership?.role !== "admin") {
    console.info("[admin-auth-password] Password authentication succeeded; admin role check denied.");
    await supabase.auth.signOut();
    return NextResponse.json({ error: "This account does not have administrator access." }, { status: 403 });
  }

  console.info("[admin-auth-password] Password authentication succeeded; admin role check passed.");
  return NextResponse.json({ authorized: true });
}
