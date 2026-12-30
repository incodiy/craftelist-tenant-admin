"use client";

import { useEffect, useRef } from "react";
import type { OrderRecord } from "@/lib/f5-api";
import type { PosOutletOption, PosPaymentMethodOption, PosTenantProfile } from "@/lib/pos-api";
import {
  computeLineUnitScaled,
  POS_DISPLAY_CHANNEL,
  POS_DISPLAY_REQUEST_STATE,
  publishDisplayState,
  scaledToDecimalString,
  type PosCartLine,
  type PosDisplaySnapshot,
  type PosPricingResult,
} from "./pos-utils";

/** Broadcasts live POS state to `/pos/customer-display` and handles cold-start sync requests. */
export function usePosDisplaySync(params: {
  tenantProfile: PosTenantProfile;
  activeOutlet: PosOutletOption | null;
  tenantTz: string;
  receiptOrder: OrderRecord | null;
  checkoutOpen: boolean;
  cart: PosCartLine[];
  orderType: "WALK_IN" | "PRE_ORDER";
  pricing: PosPricingResult;
  effectiveTotalScaled: bigint;
  pendingOrderNo?: string;
  previewPm: PosPaymentMethodOption | null;
}) {
  const latestSnapRef = useRef<PosDisplaySnapshot | null>(null);
  const {
    tenantProfile, activeOutlet, tenantTz, receiptOrder, checkoutOpen,
    cart, orderType, pricing, effectiveTotalScaled, pendingOrderNo, previewPm,
  } = params;

  useEffect(() => {
    if (!tenantProfile.business_name && !activeOutlet) return;
    const snap: PosDisplaySnapshot = {
      tenantName: tenantProfile.business_name || "Craftelist POS",
      outletName: activeOutlet?.name ?? "",
      timezone: tenantTz,
      mode: receiptOrder ? "RECEIPT" : checkoutOpen ? "PAYMENT" : cart.length > 0 ? "CART" : "IDLE",
      orderType,
      lines: cart.map((c) => ({
        name: c.name,
        qty: c.qty,
        imageUrl: c.imageUrl,
        modifiers: c.modifiers.map((m) => m.name),
        lineTotal: scaledToDecimalString(computeLineUnitScaled(c) * BigInt(c.qty)),
      })),
      subtotal: scaledToDecimalString(pricing.subtotal),
      discount: scaledToDecimalString(pricing.discount),
      deliveryFee: scaledToDecimalString(pricing.deliveryFee),
      serviceCharge: scaledToDecimalString(pricing.serviceCharge),
      tax: scaledToDecimalString(pricing.tax),
      total: scaledToDecimalString(effectiveTotalScaled),
      paymentMethodName: previewPm?.name ?? undefined,
      staticQrisUrl: previewPm?.channel_type === "STATIC_QRIS" ? (previewPm.static_qris_public_url ?? null) : null,
      orderNo: receiptOrder?.order_no ?? pendingOrderNo,
      queueLabel: receiptOrder?.queue_label,
      estimatedReadyAt: receiptOrder?.estimated_ready_at,
      updatedAt: new Date().toISOString(),
    };
    latestSnapRef.current = snap;
    publishDisplayState(snap);
  }, [
    tenantProfile.business_name, activeOutlet, tenantTz, receiptOrder,
    checkoutOpen, cart, orderType, pricing, effectiveTotalScaled, pendingOrderNo, previewPm,
  ]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(POS_DISPLAY_CHANNEL);
    ch.onmessage = (ev: MessageEvent<{ type?: string }>) => {
      if (ev.data?.type === POS_DISPLAY_REQUEST_STATE && latestSnapRef.current) {
        ch.postMessage(latestSnapRef.current);
      }
    };
    return () => ch.close();
  }, []);
}
