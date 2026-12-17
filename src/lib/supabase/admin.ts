import { NextResponse } from "next/server";
import { getSupabaseConfig } from "./config";
import { getServerSupabaseClient } from "./server";

export async function requireAdmin() {
  if (!getSupabaseConfig()) {
    return {
      client: null,
      response: NextResponse.json({ error: "Supabase is not configured." }, { status: 503 }),
    };
  }
  const client = await getServerSupabaseClient();

  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) {
    return { client: null, response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  const { data: membership, error: membershipError } = await client
    .from("cms_admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) {
    return { client: null, response: NextResponse.json({ error: "Admin roles are unavailable. Apply the latest Supabase migration." }, { status: 503 }) };
  }
  if (membership?.role !== "admin") {
    return { client: null, response: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  }

  return { client, response: null };
}
