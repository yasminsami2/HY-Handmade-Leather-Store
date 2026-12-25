import type { CartItem, Product } from "@/types";

export function findCartProduct(products: Product[], productId: string) {
  return products.find((product) => product.id === productId)
    ?? products.find((product) => product.slug === productId);
}

export function isCartVariantAvailable(item: CartItem, product?: Product) {
  if (!product || product.published === false || product.deletedAt || product.stock <= 0) return false;
  const savedColor = item.color.trim().toLocaleLowerCase();
  const colorAvailable = product.colors.some((color) => color.name.trim().toLocaleLowerCase() === savedColor);
  const sizeAvailable = product.sizes.includes(item.size) || (
    !item.size && product.sizes.length === 1 && product.sizes[0] === "One size"
  );
  return colorAvailable && sizeAvailable;
}
