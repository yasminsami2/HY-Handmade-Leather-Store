import { revalidatePath } from "next/cache";

export function revalidateStorefront() {
  for (const path of ["/", "/shop", "/about", "/contact", "/custom-orders"]) revalidatePath(path);
  revalidatePath("/products/[slug]", "page");
}
