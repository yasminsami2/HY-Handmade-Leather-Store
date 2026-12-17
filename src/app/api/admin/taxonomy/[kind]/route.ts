import { NextResponse } from "next/server";
import { revalidateStorefront } from "@/lib/cms/revalidate";
import { categoryInputSchema, collectionInputSchema } from "@/lib/cms/validation";
import { requireAdmin } from "@/lib/supabase/admin";

type TaxonomyKind = "categories" | "collections";
interface RouteContext {
  params: Promise<{ kind: string }>;
}

function isTaxonomyKind(value: string): value is TaxonomyKind {
  return value === "categories" || value === "collections";
}

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { kind } = await params;
  if (!isTaxonomyKind(kind)) return NextResponse.json({ error: "Unknown taxonomy type." }, { status: 404 });
  const { data, error } = await auth.client.from(kind).select("*").order(kind === "categories" ? "display_order" : "name").order("name");
  if (error) return NextResponse.json({ error: `Could not load ${kind}: ${error.message}` }, { status: 500 });
  if (kind === "collections") {
    return NextResponse.json((data ?? []).map(({ category_slugs, ...row }) => ({
      ...row,
      categories: category_slugs,
    })));
  }
  return NextResponse.json((data ?? []).map(({ display_order, ...row }) => ({ ...row, ...(kind === "categories" ? { displayOrder: display_order } : {}) })));
}

export async function POST(request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { kind } = await params;
  if (!isTaxonomyKind(kind)) return NextResponse.json({ error: "Unknown taxonomy type." }, { status: 404 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (kind === "categories") {
    const parsed = categoryInputSchema.safeParse(input);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid category." }, { status: 400 });
    const { displayOrder, ...category } = parsed.data;
    const { data, error } = await auth.client.from("categories").upsert({ ...category, display_order: displayOrder }).select("*").single();
    if (error) return NextResponse.json({ error: `Could not save category: ${error.message}` }, { status: 500 });
    revalidateStorefront();
    const { display_order, ...row } = data;
    return NextResponse.json({ ...row, displayOrder: display_order });
  }

  const parsed = collectionInputSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid collection." }, { status: 400 });
  const { categories, ...collection } = parsed.data;
  const { data, error } = await auth.client
    .from("collections")
    .upsert({ ...collection, category_slugs: categories })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: `Could not save collection: ${error.message}` }, { status: 500 });
  revalidateStorefront();
  const { category_slugs, ...row } = data;
  return NextResponse.json({ ...row, categories: category_slugs });
}
