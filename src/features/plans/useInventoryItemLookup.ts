"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listInventoryItemsPage, type InventoryItemDto } from "@/lib/f3-api";

const CHUNK_SIZE = 100;

/**
 * Lightweight ID-hydration cache (`Map<id, InventoryItemDto>`) for Product Studio.
 * Fetches only missing UUIDs via `?ids=...` (max 100 per call) instead of loading
 * thousands of catalog rows up front.
 */
export function useInventoryItemLookup(params: {
  enabled: boolean;
  auth: TenantAuthOptions;
  itemIds: string[];
}) {
  const { enabled, auth, itemIds } = params;
  const [itemMap, setItemMap] = useState<Map<string, InventoryItemDto>>(() => new Map());
  const [lookupError, setLookupError] = useState<Error | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const inflightRef = useRef<Set<string>>(new Set());

  const missingKey = useMemo(() => {
    const uniq = Array.from(new Set(itemIds.map((s) => s.trim()).filter(Boolean)));
    return uniq.filter((id) => !itemMap.has(id)).sort().join(",");
  }, [itemIds, itemMap]);

  useEffect(() => {
    if (!enabled || !missingKey) return;
    const missing = missingKey.split(",").filter((id) => !inflightRef.current.has(id));
    if (missing.length === 0) return;

    const ctrl = new AbortController();
    missing.forEach((id) => inflightRef.current.add(id));
    setLookupError(null);

    const chunks: string[][] = [];
    for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
      chunks.push(missing.slice(i, i + CHUNK_SIZE));
    }

    Promise.all(
      chunks.map((ids) =>
        listInventoryItemsPage(auth, { page: 1, perPage: CHUNK_SIZE, ids }, ctrl.signal),
      ),
    )
      .then((responses) => {
        if (ctrl.signal.aborted) return;
        setItemMap((prev) => {
          const next = new Map(prev);
          for (const res of responses) {
            for (const row of res.data) {
              next.set(row.id, row);
            }
          }
          return next;
        });
      })
      .catch((err) => {
        if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setLookupError(err instanceof Error ? err : new Error("Gagal memuat detail bahan terpilih."));
      })
      .finally(() => {
        missing.forEach((id) => inflightRef.current.delete(id));
      });

    return () => {
      ctrl.abort();
      missing.forEach((id) => inflightRef.current.delete(id));
    };
  }, [enabled, auth, missingKey, retryTick]);

  const registerItem = useCallback((item: InventoryItemDto) => {
    setItemMap((prev) => {
      const next = new Map(prev);
      next.set(item.id, item);
      return next;
    });
  }, []);

  const retryLookup = useCallback(() => setRetryTick((t) => t + 1), []);

  return { itemMap, lookupError, retryLookup, registerItem };
}
