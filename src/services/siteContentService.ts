import { defaultSiteContent, type SiteContentKey } from "@/data/siteContent";
import { getPublicSupabaseClient } from "@/lib/supabase/server";

export async function getSiteContent<K extends SiteContentKey>(key: K): Promise<(typeof defaultSiteContent)[K]> {
  const client = getPublicSupabaseClient();
  if (!client) return defaultSiteContent[key];

  const { data, error } = await client
    .from("site_content")
    .select("content")
    .eq("content_key", key)
    .eq("published", true)
    .maybeSingle();
  if (error) throw new Error(`Could not load ${key} content: ${error.message}`);
  return (data?.content ?? defaultSiteContent[key]) as (typeof defaultSiteContent)[K];
}
