"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/types";

export function useOfferRefresh(products: Product[]) {
  const router = useRouter();

  useEffect(() => {
    const now = Date.now();
    const nextChange = products
      .map((product) => product.offerRefreshAt ? new Date(product.offerRefreshAt).getTime() : Number.POSITIVE_INFINITY)
      .filter((time) => Number.isFinite(time) && time > now)
      .sort((a, b) => a - b)[0];
    if (!nextChange) return;
    const timeout = window.setTimeout(() => router.refresh(), Math.min(nextChange - now + 250, 2_147_000_000));
    return () => window.clearTimeout(timeout);
  }, [products, router]);
}
