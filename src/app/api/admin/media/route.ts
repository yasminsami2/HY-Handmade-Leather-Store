import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin";
import { z } from "zod";

const allowedTypes = new Map([
  ["image/jpeg", { category: "image", extension: "jpg", maxBytes: 20 * 1024 * 1024 }],
  ["image/png", { category: "image", extension: "png", maxBytes: 20 * 1024 * 1024 }],
  ["image/webp", { category: "image", extension: "webp", maxBytes: 20 * 1024 * 1024 }],
  ["image/avif", { category: "image", extension: "avif", maxBytes: 20 * 1024 * 1024 }],
  ["video/mp4", { category: "video", extension: "mp4", maxBytes: 100 * 1024 * 1024 }],
  ["video/webm", { category: "video", extension: "webm", maxBytes: 100 * 1024 * 1024 }],
  ["video/quicktime", { category: "video", extension: "mov", maxBytes: 100 * 1024 * 1024 }],
]);

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { data, error } = await auth.client
    .from("cms_media")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: `Could not load media: ${error.message}` }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = z.object({
    storage_path: z.string().regex(/^(image|video)\/[a-f0-9-]+\.(jpg|png|webp|avif|mp4|webm|mov)$/i),
    public_url: z.string().url().max(2048),
    file_name: z.string().trim().min(1).max(240),
    media_type: z.enum(["image", "video"]),
    mime_type: z.string(),
    file_size: z.number().int().positive().max(100 * 1024 * 1024),
  }).safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid media details." }, { status: 400 });
  const mediaType = allowedTypes.get(parsed.data.mime_type);
  if (!mediaType || parsed.data.media_type !== mediaType.category ||
      parsed.data.file_size > mediaType.maxBytes ||
      !parsed.data.storage_path.startsWith(`${mediaType.category}/`)) {
    return NextResponse.json({ error: "The file type, path, or size is not allowed." }, { status: 400 });
  }
  const { data, error } = await auth.client
    .from("cms_media")
    .insert({
      ...parsed.data,
    })
    .select("*")
    .single();
  if (error) {
    return NextResponse.json({ error: `Could not save media details: ${error.message}. The uploaded file remains in storage; delete it from the media library after refreshing.` }, { status: 500 });
  }
  return NextResponse.json(data, { status: 201 });
}
