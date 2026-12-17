import { NextResponse } from "next/server";
import { productService } from "@/services/productService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams.get("ids") ?? "";
  const ids = [...new Set(search.split(",").filter(Boolean))];
  if (ids.length > 100 || ids.some((id) => !/^[a-zA-Z0-9_-]{1,100}$/.test(id))) {
    return NextResponse.json({ error: "Invalid product IDs." }, { status: 400 });
  }
  const products = await productService.getAll();
  return NextResponse.json(products.filter((product) => ids.includes(product.id)));
}
