import { NextResponse } from "next/server";
import { defaultSiteContent } from "@/data/siteContent";
import { revalidateStorefront } from "@/lib/cms/revalidate";
import { contentInputSchema, validateContent } from "@/lib/cms/validation";
import { requireAdmin } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { data, error } = await auth.client.from("site_content").select("*").order("content_key");
  if (error) return NextResponse.json({ error: `Could not load website content: ${error.message}` }, { status: 500 });
  const saved = new Map((data ?? []).map((row) => [row.content_key, row]));
  return NextResponse.json(
    Object.entries(defaultSiteContent).map(([key, fallback]) => {
      const row = saved.get(key);
      const content = { ...fallback, ...(row?.content ?? {}) };
      const resolvedContent = key === "settings" ? {
        ...content,
        email: defaultSiteContent.settings.email,
        phone: defaultSiteContent.settings.phone,
        whatsappNumber: defaultSiteContent.settings.whatsappNumber,
        instagram: defaultSiteContent.settings.instagram,
        instagramHandle: defaultSiteContent.settings.instagramHandle,
        facebook: defaultSiteContent.settings.facebook,
        tiktok: defaultSiteContent.settings.tiktok,
      } : content;
      return { key, content: resolvedContent, published: row?.published ?? true, updated_at: row?.updated_at ?? null };
    }),
  );
}

export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!input || typeof input !== "object" || !("key" in input) || typeof input.key !== "string" ||
      !Object.hasOwn(defaultSiteContent, input.key)) {
    return NextResponse.json({ error: "Unknown website content section." }, { status: 400 });
  }
  const parsed = contentInputSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid content." }, { status: 400 });
  const validatedContent = validateContent(input.key as keyof typeof defaultSiteContent, parsed.data.content);
  if (!validatedContent.success) {
    return NextResponse.json({ error: validatedContent.error.issues[0]?.message ?? "Invalid content values." }, { status: 400 });
  }

  const { data, error } = await auth.client
    .from("site_content")
    .upsert({
      content_key: input.key,
      content: validatedContent.data,
      published: parsed.data.published,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: `Could not save website content: ${error.message}` }, { status: 500 });
  revalidateStorefront();
  return NextResponse.json(data);
}
