"use client";

import { useEffect } from "react";
import {
  cacheOfflineSuppliers,
  type CachedSupplier,
} from "@/lib/offline/database";

type OfflineSuppliersCacheProps = {
  suppliers: Array<Omit<CachedSupplier, "cachedAt">>;
};

export default function OfflineSuppliersCache({
  suppliers,
}: OfflineSuppliersCacheProps) {
  useEffect(() => {
    if (!navigator.onLine) return;

    void cacheOfflineSuppliers(suppliers).catch((error) => {
      console.error("Could not cache offline suppliers:", error);
    });
  }, [suppliers]);

  return null;
}