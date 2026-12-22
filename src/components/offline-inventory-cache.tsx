"use client";

import { useEffect } from "react";
import {
  cacheOfflineInventoryMedicines,
  type CachedInventoryMedicine,
} from "@/lib/offline/database";

type OfflineInventoryCacheProps = {
  medicines: Array<Omit<CachedInventoryMedicine, "cachedAt">>;
};

export default function OfflineInventoryCache({
  medicines,
}: OfflineInventoryCacheProps) {
  useEffect(() => {
    if (!navigator.onLine) return;

    void cacheOfflineInventoryMedicines(medicines).catch((error) => {
      console.error("Could not cache offline inventory medicines:", error);
    });
  }, [medicines]);

  return null;
}