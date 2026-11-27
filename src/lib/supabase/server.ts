import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./config";

let publicClient: SupabaseClient | null = null;

export function getPublicSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) return null;
  publicClient ??= createClient(config.url, config.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return publicClient;
}

export async function getServerSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured.");
  const cookieStore = await cookies();

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (updates) => {
        updates.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
}
