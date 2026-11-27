import { NextResponse } from "next/server";
import { revalidateStorefront } from "@/lib/cms/revalidate";
import { requireAdmin } from "@/lib/supabase/admin";

type TaxonomyKind = "categories" | "collections";
interface RouteContext {
  params: Promise<{ kind: string; slug: string }>;
}

function isTaxonomyKind(value: string): value is TaxonomyKind {
  return value === "categories" || value === "collections";
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { kind, slug } = await params;
  if (!isTaxonomyKind(kind)) return NextResponse.json({ error: "Unknown taxonomy type." }, { status: 404 });

  if (kind === "categories") {
    const { data: products, error: productError } = await auth.client
      .from("products")
      .select("id")
      .eq("category", slug)
      .limit(1);
    if (productError) return NextResponse.json({ error: `Could not check category usage: ${productError.message}` }, { status: 500 });
    if (products?.length) return NextResponse.json({ error: "Move products to another category before deleting this category." }, { status: 409 });
    const { data: collections, error: collectionError } = await auth.client
      .from("collections")
      .select("slug,category_slugs")
      .contains("category_slugs", [slug])
      .limit(1);
    if (collectionError) return NextResponse.json({ error: `Could not check collection usage: ${collectionError.message}` }, { status: 500 });
    if (collections?.length) return NextResponse.json({ error: "Remove this category from its collections before deleting it." }, { status: 409 });
  }

  const { data, error } = await auth.client.from(kind).delete().eq("slug", slug).select("slug").maybeSingle();
  if (error) return NextResponse.json({ error: `Could not delete ${kind.slice(0, -1)}: ${error.message}` }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Item not found." }, { status: 404 });
  revalidateStorefront();
  return NextResponse.json({ success: true });
}
