import { NextResponse } from "next/server";
import { getAdminEmail, getSupabaseConfig } from "./config";
import { getServerSupabaseClient } from "./server";

export async function requireAdmin() {
  const expectedEmail = getAdminEmail();
  if (!expectedEmail) {
    return {
      client: null,
      response: NextResponse.json({ error: "CMS_ADMIN_EMAIL is not configured." }, { status: 503 }),
    };
  }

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
  if (user.email?.trim().toLowerCase() !== expectedEmail) {
    return { client: null, response: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  }

  return { client, response: null };
}
