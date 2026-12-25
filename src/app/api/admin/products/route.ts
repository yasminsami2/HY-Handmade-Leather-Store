import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin";
import { productFromRow, productInputSchema, productToRow } from "@/lib/cms/validation";
import { revalidateStorefront } from "@/lib/cms/revalidate";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { data, error } = await auth.client
    .from("products")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: `Could not load products: ${error.message}` }, { status: 500 });
  return NextResponse.json((data ?? []).map((row) => productFromRow(row)));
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
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid product details." }, { status: 400 });

  const row = productToRow(parsed.data, crypto.randomUUID());
  const { data, error } = await auth.client.from("products").insert(row).select("*").single();
  if (error) return NextResponse.json({ error: `Could not create product: ${error.message}` }, { status: error.code === "23505" ? 409 : 500 });
  revalidateStorefront();
  return NextResponse.json(productFromRow(data), { status: 201 });
}
