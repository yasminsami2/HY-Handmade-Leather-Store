"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/types";

export function useStoreProducts(productIds: string[]) {
  const idsKey = [...new Set(productIds)].sort().join(",");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(Boolean(idsKey));
  const [resolvedIdsKey, setResolvedIdsKey] = useState("");
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const now = Date.now();
    const nextChange = products
      .map((product) => product.offerRefreshAt ? new Date(product.offerRefreshAt).getTime() : Number.POSITIVE_INFINITY)
      .filter((time) => Number.isFinite(time) && time > now)
      .sort((a, b) => a - b)[0];
    if (!nextChange) return;
    const timeout = window.setTimeout(() => setRefreshKey((value) => value + 1), Math.min(nextChange - now + 250, 2_147_000_000));
    return () => window.clearTimeout(timeout);
  }, [products]);

  useEffect(() => {
    if (!idsKey) {
      setProducts([]);
      setLoading(false);
      setResolvedIdsKey("");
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
      .then((result) => {
        setProducts(result);
        setResolvedIdsKey(idsKey);
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "Could not load products.");
        setResolvedIdsKey(idsKey);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [idsKey, refreshKey]);

  return { products, loading: loading || (Boolean(idsKey) && resolvedIdsKey !== idsKey), error };
}
