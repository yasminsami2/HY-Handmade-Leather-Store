import { NextResponse } from "next/server";
import { offerInputSchema } from "@/lib/cms/validation";
import { revalidateStorefront } from "@/lib/cms/revalidate";
import { requireAdmin } from "@/lib/supabase/admin";

function offerFromRow(row: Record<string, unknown>) {
  const assignments = row.offer_products as { product_id: string }[] | null;
  return {
    id: row.id,
    name: row.name,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    enabled: row.enabled,
    productIds: (assignments ?? []).map((item) => item.product_id),
  };
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { data, error } = await auth.client
    .from("offers")
    .select("*, offer_products(product_id)")
    .order("starts_at", { ascending: false });
  if (error) return NextResponse.json({ error: `Could not load offers: ${error.message}` }, { status: 500 });
  return NextResponse.json((data ?? []).map((row) => offerFromRow(row)));
}

async function saveOffer(request: Request, id: string | null) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = offerInputSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid offer details." }, { status: 400 });
  const offerId = id ?? crypto.randomUUID();
  const { data, error } = await auth.client.rpc("save_admin_offer", {
    p_id: offerId,
    p_name: parsed.data.name,
    p_discount_type: parsed.data.discountType,
    p_discount_value: parsed.data.discountValue,
    p_starts_at: parsed.data.startsAt,
    p_ends_at: parsed.data.endsAt,
    p_enabled: parsed.data.enabled,
    p_product_ids: parsed.data.productIds,
  });
  if (error) {
    const status = error.code === "23P01" ? 409 : error.code === "P0002" ? 404 : 400;
    return NextResponse.json({ error: error.message || "Could not save offer." }, { status });
  }
  revalidateStorefront();
  return NextResponse.json({ id: data, ...parsed.data });
}

export async function POST(request: Request) {
  return saveOffer(request, null);
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !("id" in body) || typeof body.id !== "string") {
    return NextResponse.json({ error: "Offer ID is required." }, { status: 400 });
  }
  const id = body.id;
  const { id: _id, ...offer } = body;
  return saveOffer(new Request(request.url, { method: "POST", headers: request.headers, body: JSON.stringify(offer) }), id);
}
