"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/types";

export function useStoreProducts(productIds: string[]) {
  const idsKey = [...new Set(productIds)].sort().join(",");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(Boolean(idsKey));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!idsKey) {
      setProducts([]);
      setLoading(false);
      setError("");
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/products?ids=${encodeURIComponent(idsKey)}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load products.");
        return result as Product[];
      })
      .then(setProducts)
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "Could not load products.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [idsKey]);

  return { products, loading, error };
}
