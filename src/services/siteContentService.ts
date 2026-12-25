import { defaultSiteContent, type SiteContentKey } from "@/data/siteContent";
import { getPublicSupabaseClient } from "@/lib/supabase/server";

type FetchFailureCategory = "network" | "dns" | "tls" | "http" | "unknown";

const safeNetworkCodes = new Set([
  "EACCES", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH", "EPIPE",
]);
const safeDnsCodes = new Set(["ENOTFOUND", "EAI_AGAIN", "EAI_FAIL", "EAI_NODATA"]);
const safeTlsCodes = new Set([
  "CERT_HAS_EXPIRED", "CERT_NOT_YET_VALID", "CERT_REVOKED", "DEPTH_ZERO_SELF_SIGNED_CERT",
  "ERR_TLS_CERT_ALTNAME_INVALID", "ERR_TLS_CERT_SIGNATURE_ALGORITHM_UNSUPPORTED",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "ERR_SSL_PROTOCOL_ERROR",
]);

function diagnoseFetchFailure(error: unknown): {
  category: FetchFailureCategory;
  code?: string;
  httpStatus?: number;
} {
  let current: unknown = error;
  let isFetchFailure = false;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    const record = current as { cause?: unknown; code?: unknown; message?: unknown; status?: unknown };
    if (typeof record.status === "number" && record.status >= 100 && record.status <= 599) {
      return { category: "http", httpStatus: record.status };
    }
    if (record.message === "TypeError: fetch failed" || record.message === "fetch failed") isFetchFailure = true;
    if (typeof record.code === "string") {
      if (safeDnsCodes.has(record.code)) return { category: "dns", code: record.code };
      if (safeTlsCodes.has(record.code) || record.code.startsWith("ERR_TLS_")) {
        return { category: "tls", code: safeTlsCodes.has(record.code) ? record.code : "ERR_TLS_*" };
      }
      if (safeNetworkCodes.has(record.code)) return { category: "network", code: record.code };
    }
    current = record.cause;
  }
  if (error instanceof TypeError || isFetchFailure) return { category: "network" };
  return { category: "unknown" };
}

export async function getSiteContent<K extends SiteContentKey>(key: K): Promise<(typeof defaultSiteContent)[K]> {
  const client = getPublicSupabaseClient();
  if (!client) return defaultSiteContent[key];

  let cmsContent: Record<string, unknown> = {};
  let queryError: unknown = null;
  try {
    const { data, error } = await client
      .from("site_content")
      .select("content")
      .eq("content_key", key)
      .eq("published", true)
      .maybeSingle();
    if (error) queryError = error;
    else if (data?.content && typeof data.content === "object" && !Array.isArray(data.content)) {
      cmsContent = data.content as Record<string, unknown>;
    }
  } catch (error) {
    queryError = error;
  }
  if (queryError) {
    const diagnostic = diagnoseFetchFailure(queryError);
    console.error("[site-content] Supabase read failed.", {
      contentKey: key,
      category: diagnostic.category,
      ...(diagnostic.code ? { code: diagnostic.code } : {}),
      ...(diagnostic.httpStatus ? { httpStatus: diagnostic.httpStatus } : {}),
    });
    if (["network", "dns", "tls"].includes(diagnostic.category)) return defaultSiteContent[key];
    throw new Error(`Could not load ${key} content: Supabase ${diagnostic.category} failure.`);
  }
  const content = { ...defaultSiteContent[key], ...cmsContent };
  if (key === "settings") {
    const approved = defaultSiteContent.settings;
    Object.assign(content, {
      email: approved.email,
      phone: approved.phone,
      whatsappNumber: approved.whatsappNumber,
      instagram: approved.instagram,
      instagramHandle: approved.instagramHandle,
      facebook: approved.facebook,
      tiktok: approved.tiktok,
    });
  }
  return content as (typeof defaultSiteContent)[K];
}
