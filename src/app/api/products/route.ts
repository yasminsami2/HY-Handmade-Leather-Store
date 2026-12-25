import { NextResponse } from "next/server";
import { productService } from "@/services/productService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const search = searchParams.get("ids") ?? "";
  const ids = [...new Set(search.split(",").filter(Boolean))];
  if (ids.length > 100 || ids.some((id) => !/^[a-zA-Z0-9_-]{1,100}$/.test(id))) {
    return NextResponse.json({ error: "Invalid product IDs." }, { status: 400 });
  }
  if (searchParams.has("ids")) {
    try {
      return NextResponse.json(await productService.getByIds(ids));
    } catch {
      return NextResponse.json({ error: "Could not load the current product catalog. Please try again." }, { status: 503 });
    }
  }
  return NextResponse.json(await productService.getAll());
}
