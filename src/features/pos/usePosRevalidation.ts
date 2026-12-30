"use client";

import { useCallback, useState } from "react";
import type { TenantAuthOptions } from "@/lib/api-client";
import { checkVariantsAvailability } from "@/lib/pos-api";
import {
  evaluateCartConflicts,
  type CartConflictItem,
  type HeldCart,
  type PosCartLine,
} from "./pos-utils";

export interface PendingConflictState {
  title: string;
  targetOrderType: "WALK_IN" | "PRE_ORDER";
  targetOutletId: string;
  conflicts: CartConflictItem[];
  sourceLines: PosCartLine[];
  recallHeldEntry?: HeldCart;
}

/**
 * Shared DRY revalidation hook covering:
 * - Tab switching (`PRE_ORDER <-> WALK_IN`, `P0-11`),
 * - `HeldCart` recall (`P1-11`),
 * - Outlet switching with active cart (`P0-8`).
 */
export function usePosRevalidation(params: {
  auth: TenantAuthOptions | null;
  outletId: string;
  orderType: "WALK_IN" | "PRE_ORDER";
  cart: PosCartLine[];
  setCart: (updater: PosCartLine[] | ((prev: PosCartLine[]) => PosCartLine[])) => void;
  setOrderType: (mode: "WALK_IN" | "PRE_ORDER") => void;
  setOutletId: (id: string) => void;
  setPage: (p: number) => void;
  onSyncGlobalOutlet: (id: string) => void;
  onResetDelivery: () => void;
  onHoldCurrentCart: () => void;
  onApplyHeldMetadata: (hc: HeldCart) => void;
  onRemoveHeldEntry: (id: string) => void;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}) {
  const { auth, outletId, orderType, cart } = params;
  const [conflictState, setConflictState] = useState<PendingConflictState | null>(null);
  const [checking, setChecking] = useState(false);

  const applyAdjustedLines = useCallback(
    (source: PosCartLine[], conflicts: CartConflictItem[]): PosCartLine[] => {
      const byLine = new Map<string, CartConflictItem[]>();
      for (const c of conflicts) {
        const arr = byLine.get(c.lineKey) ?? [];
        arr.push(c);
        byLine.set(c.lineKey, arr);
      }
      const next: PosCartLine[] = [];
      const usedByVariant = new Map<string, number>();
      for (const line of source) {
        const issues = byLine.get(line.lineKey) ?? [];
        if (issues.some((i) => i.reason === "INACTIVE" || i.reason === "INCOMPATIBLE_MODE" || i.reason === "OUT_OF_STOCK")) {
          continue;
        }
        let price = line.unitPrice;
        let qty = line.qty;
        for (const issue of issues) {
          if (issue.latestPrice) price = issue.latestPrice;
          if (issue.reason === "INSUFFICIENT_STOCK") {
            const already = usedByVariant.get(line.variantId) ?? 0;
            qty = Math.max(0, Math.min(qty, issue.maxAllowedQty - already));
          }
        }
        if (qty <= 0) continue;
        usedByVariant.set(line.variantId, (usedByVariant.get(line.variantId) ?? 0) + qty);
        next.push({ ...line, qty, unitPrice: price });
      }
      return next;
    },
    [],
  );

  const revalidateAndCommit = useCallback(
    async (opts: {
      title: string;
      targetOutletId: string;
      targetOrderType: "WALK_IN" | "PRE_ORDER";
      sourceLines: PosCartLine[];
      recallHeldEntry?: HeldCart;
      isOutletChange?: boolean;
    }) => {
      const commitDirect = (lines: PosCartLine[]) => {
        if (opts.isOutletChange) {
          params.setOutletId(opts.targetOutletId);
          params.onSyncGlobalOutlet(opts.targetOutletId);
          params.onResetDelivery();
        }
        params.setOrderType(opts.targetOrderType);
        params.setPage(1);
        params.setCart(lines);
        if (opts.recallHeldEntry) {
          params.onApplyHeldMetadata(opts.recallHeldEntry);
          params.onRemoveHeldEntry(opts.recallHeldEntry.id);
        }
      };

      if (!auth || !opts.targetOutletId || opts.sourceLines.length === 0) {
        commitDirect(opts.sourceLines);
        return;
      }

      setChecking(true);
      try {
        const variantIds = Array.from(new Set(opts.sourceLines.map((l) => l.variantId)));
        const res = await checkVariantsAvailability(auth, {
          outlet_id: opts.targetOutletId,
          order_type: opts.targetOrderType,
          variant_ids: variantIds,
        });
        const avail = res.data ?? [];
        const byVar = new Map(avail.map((a) => [a.variant_id, a]));
        const hydratedLines = opts.sourceLines.map((l) => {
          const info = byVar.get(l.variantId);
          return info
            ? {
                ...l,
                productFulfillmentMode: info.product_fulfillment_mode,
                availableQty: info.available_qty,
              }
            : l;
        });
        const conflicts = evaluateCartConflicts(hydratedLines, avail, opts.targetOrderType);
        if (conflicts.length === 0) {
          commitDirect(hydratedLines);
          return;
        }
        setConflictState({
          title: opts.title,
          targetOrderType: opts.targetOrderType,
          targetOutletId: opts.targetOutletId,
          conflicts,
          sourceLines: hydratedLines,
          recallHeldEntry: opts.recallHeldEntry,
        });
      } catch (err) {
        params.onFeedback({
          kind: "error",
          text: err instanceof Error ? err.message : "Gagal memeriksa ulang stok & mode produk.",
        });
      } finally {
        setChecking(false);
      }
    },
    [auth, params],
  );

  const requestOrderTypeChange = useCallback(
    (nextMode: "WALK_IN" | "PRE_ORDER") => {
      if (nextMode === orderType) return;
      void revalidateAndCommit({
        title: `Penyesuaian Keranjang ke ${nextMode === "WALK_IN" ? "Walk-In" : "Pre-Order"}`,
        targetOutletId: outletId,
        targetOrderType: nextMode,
        sourceLines: cart,
      });
    },
    [orderType, outletId, cart, revalidateAndCommit],
  );

  const requestRecallHeld = useCallback(
    (entry: HeldCart) => {
      void revalidateAndCommit({
        title: `Tinjau Keranjang Parkir "${entry.label}"`,
        targetOutletId: outletId,
        targetOrderType: entry.orderType,
        sourceLines: entry.lines,
        recallHeldEntry: entry,
      });
    },
    [outletId, revalidateAndCommit],
  );

  const confirmAutoAdjust = useCallback(() => {
    if (!conflictState) return;
    const adjusted = applyAdjustedLines(conflictState.sourceLines, conflictState.conflicts);
    const isOutletChange = conflictState.targetOutletId !== outletId;
    if (isOutletChange) {
      params.setOutletId(conflictState.targetOutletId);
      params.onSyncGlobalOutlet(conflictState.targetOutletId);
      params.onResetDelivery();
    }
    params.setOrderType(conflictState.targetOrderType);
    params.setPage(1);
    params.setCart(adjusted);
    if (conflictState.recallHeldEntry) {
      params.onApplyHeldMetadata(conflictState.recallHeldEntry);
      params.onRemoveHeldEntry(conflictState.recallHeldEntry.id);
    }
    const removed = conflictState.sourceLines.length - adjusted.length;
    params.onFeedback({
      kind: "success",
      text:
        removed > 0
          ? `Mode diperbarui. ${removed} item tidak kompatibel/habis dihapus dan harga disegarkan.`
          : "Mode & qty keranjang berhasil disesuaikan dengan stok terbaru.",
    });
    setConflictState(null);
  }, [conflictState, outletId, applyAdjustedLines, params]);

  const confirmHoldAndClear = useCallback(() => {
    if (!conflictState) return;
    if (!conflictState.recallHeldEntry && cart.length > 0) {
      params.onHoldCurrentCart();
    }
    if (conflictState.targetOutletId !== outletId) {
      params.setOutletId(conflictState.targetOutletId);
      params.onSyncGlobalOutlet(conflictState.targetOutletId);
      params.onResetDelivery();
    }
    params.setOrderType(conflictState.targetOrderType);
    params.setPage(1);
    params.setCart([]);
    setConflictState(null);
  }, [conflictState, cart.length, outletId, params]);

  return {
    conflictState,
    checking,
    setConflictState,
    requestOrderTypeChange,
    requestRecallHeld,
    confirmAutoAdjust,
    confirmHoldAndClear,
  };
}
