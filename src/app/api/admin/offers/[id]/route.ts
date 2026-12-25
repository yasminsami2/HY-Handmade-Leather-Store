import { NextResponse } from "next/server";
import { revalidateStorefront } from "@/lib/cms/revalidate";
import { requireAdmin } from "@/lib/supabase/admin";
import { z } from "zod";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await params;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = z.object({ enabled: z.boolean() }).safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Choose whether the offer is enabled." }, { status: 400 });
  const { data: current, error: lookupError } = await auth.client
    .from("offers")
    .select("*, offer_products(product_id)")
    .eq("id", id)
    .maybeSingle();
  if (lookupError) return NextResponse.json({ error: `Could not load offer: ${lookupError.message}` }, { status: 500 });
  if (!current) return NextResponse.json({ error: "Offer not found." }, { status: 404 });
  const { error } = await auth.client.rpc("save_admin_offer", {
    p_id: id,
    p_name: current.name,
    p_discount_type: current.discount_type,
    p_discount_value: current.discount_value,
    p_starts_at: current.starts_at,
    p_ends_at: current.ends_at,
    p_enabled: parsed.data.enabled,
    p_product_ids: (current.offer_products ?? []).map((item: { product_id: string }) => item.product_id),
  });
  if (error) return NextResponse.json({ error: error.message || "Could not update offer." }, { status: error.code === "23P01" ? 409 : 400 });
  revalidateStorefront();
  return NextResponse.json({ success: true });
}
