import { NextResponse } from "next/server";
import { productFromRow, productInputSchema, productToRow } from "@/lib/cms/validation";
import { revalidateStorefront } from "@/lib/cms/revalidate";
import { requireAdmin } from "@/lib/supabase/admin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await params;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid product details." }, { status: 400 });

  const { data: existing, error: lookupError } = await auth.client
    .from("products")
    .select("slug")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (lookupError) return NextResponse.json({ error: `Could not load product: ${lookupError.message}` }, { status: 500 });
  if (!existing) return NextResponse.json({ error: "Product not found." }, { status: 404 });

  const { data, error } = await auth.client
    .from("products")
    .update(productToRow({ ...parsed.data, slug: existing.slug }, id))
    .eq("id", id)
    .is("deleted_at", null)
    .select("*")
    .maybeSingle();
  if (error) return NextResponse.json({ error: `Could not update product: ${error.message}` }, { status: error.code === "23505" ? 409 : 500 });
  if (!data) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  revalidateStorefront();
  return NextResponse.json(productFromRow(data));
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await params;
  const { data, error } = await auth.client
    .from("products")
    .update({ published: false, deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: `Could not delete product: ${error.message}` }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  revalidateStorefront();
  return NextResponse.json({ success: true });
}
