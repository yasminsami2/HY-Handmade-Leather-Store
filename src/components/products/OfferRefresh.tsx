"use client";

import type { Product } from "@/types";
import { useOfferRefresh } from "@/hooks/useOfferRefresh";

export function OfferRefresh({ products }: { products: Product[] }) {
  useOfferRefresh(products);
  return null;
}
