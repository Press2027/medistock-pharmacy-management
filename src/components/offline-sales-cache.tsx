"use client";

import { useEffect } from "react";
import {
  cacheOfflineSales,
  type CachedSale,
} from "@/lib/offline/database";

type OfflineSalesCacheProps = {
  sales: Array<Omit<CachedSale, "cachedAt">>;
};

export default function OfflineSalesCache({
  sales,
}: OfflineSalesCacheProps) {
  useEffect(() => {
    if (!navigator.onLine) return;

    void cacheOfflineSales(sales).catch((error) => {
      console.error("Could not cache offline sales:", error);
    });
  }, [sales]);

  return null;
}