import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await params;
  const { data: media, error: lookupError } = await auth.client
    .from("cms_media")
    .select("id,storage_path")
    .eq("id", id)
    .maybeSingle();
  if (lookupError) return NextResponse.json({ error: `Could not find media: ${lookupError.message}` }, { status: 500 });
  if (!media) return NextResponse.json({ error: "Media not found." }, { status: 404 });

  const { error: storageError } = await auth.client.storage.from("cms-media").remove([media.storage_path]);
  if (storageError) return NextResponse.json({ error: `Could not delete the stored file: ${storageError.message}` }, { status: 500 });
  const { error } = await auth.client.from("cms_media").delete().eq("id", id);
  if (error) return NextResponse.json({ error: `File removed, but its media record could not be deleted: ${error.message}` }, { status: 500 });
  return NextResponse.json({ success: true });
}
