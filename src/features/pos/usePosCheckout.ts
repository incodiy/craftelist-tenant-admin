"use client";

import { useCallback } from "react";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  addOrderPayment,
  createOrder,
  getOrderDetail,
  makeIdemKey,
  type CashierShift,
  type OrderRecord,
} from "@/lib/f5-api";
import type { PosCustomerOption, PosPaymentMethodOption } from "@/lib/pos-api";
import type { ConfirmedPaymentLeg } from "./PosPaymentSheet";
import { buildZonedIsoString, type PosCartLine } from "./pos-utils";

/** Encapsulates server-authoritative order creation, idempotent payment replay & split check (`P0-14`, `P1-13`). */
export function usePosCheckout(params: {
  auth: TenantAuthOptions | null;
  outletId: string;
  activeShift: CashierShift | null;
  selectedCustomer: PosCustomerOption | null;
  fulfillmentType: "PICKUP" | "DELIVERY";
  deliveryZoneId: string;
  courierId: string;
  driverName: string;
  driverPhone: string;
  trackingRef: string;
  deliveryAddress: string;
  orderType: "WALK_IN" | "PRE_ORDER";
  pickupDate: string;
  servingTime: string;
  productionStartDate: string;
  tenantTz: string;
  promoCode: string;
  promoValid: boolean;
  cart: PosCartLine[];
  pendingOrder: { order: OrderRecord; payIdemKey: string; paidParts: number } | null;
  setPendingOrder: (v: { order: OrderRecord; payIdemKey: string; paidParts: number } | null) => void;
  setBusy: (b: boolean) => void;
  setFeedback: (fb: { kind: "success" | "error"; text: string } | null) => void;
  setLastPaymentMethodName: (n: string) => void;
  setReceiptOrder: (o: OrderRecord | null) => void;
  setCart: (lines: PosCartLine[]) => void;
  setPromoCode: (c: string) => void;
  setSelectedCustomer: (c: PosCustomerOption | null) => void;
  setProductionStartDate: (d: string) => void;
  setCheckoutOpen: (o: boolean) => void;
  setPreviewPm: (pm: PosPaymentMethodOption | null) => void;
  resetDeliveryFields: () => void;
  loadCatalog: () => Promise<void>;
}) {
  const {
    auth, outletId, activeShift, selectedCustomer, fulfillmentType, deliveryZoneId, courierId,
    driverName, driverPhone, trackingRef, deliveryAddress, orderType, pickupDate, servingTime,
    productionStartDate, tenantTz, promoCode, promoValid, cart, pendingOrder, setPendingOrder,
    setBusy, setFeedback, setLastPaymentMethodName, setReceiptOrder, setCart, setPromoCode,
    setSelectedCustomer, setProductionStartDate, setCheckoutOpen, setPreviewPm,
    resetDeliveryFields, loadCatalog,
  } = params;

  return useCallback(async (payments: ConfirmedPaymentLeg[]) => {
    if (!auth || !outletId || payments.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      let targetOrder = pendingOrder?.order ?? null;
      let payIdemKey = pendingOrder?.payIdemKey ?? makeIdemKey("web-pos-pay");
      let paidParts = pendingOrder?.paidParts ?? 0;

      if (!targetOrder) {
        const servingAtIso =
          orderType === "PRE_ORDER" && pickupDate
            ? buildZonedIsoString(pickupDate, servingTime || "09:00", tenantTz)
            : undefined;
        const created = await createOrder(
          auth,
          {
            outlet_id: outletId,
            cashier_shift_id: activeShift?.id,
            customer_id: selectedCustomer?.id,
            delivery_zone_id: fulfillmentType === "DELIVERY" && deliveryZoneId ? deliveryZoneId : undefined,
            courier_id: fulfillmentType === "DELIVERY" && courierId ? courierId : undefined,
            delivery_driver_name: fulfillmentType === "DELIVERY" && driverName.trim() ? driverName.trim() : undefined,
            delivery_driver_phone: fulfillmentType === "DELIVERY" && driverPhone.trim() ? driverPhone.trim() : undefined,
            delivery_tracking_ref: fulfillmentType === "DELIVERY" && trackingRef.trim() ? trackingRef.trim() : undefined,
            channel: "WEB_POS",
            order_type: orderType,
            fulfillment_type: fulfillmentType,
            pickup_date: orderType === "PRE_ORDER" ? pickupDate : undefined,
            production_start_date: orderType === "PRE_ORDER" && productionStartDate ? productionStartDate : undefined,
            serving_at: servingAtIso,
            delivery_address: fulfillmentType === "DELIVERY" ? deliveryAddress.trim() || undefined : undefined,
            promo_code: promoCode.trim() && promoValid ? promoCode.trim() : undefined,
            items: cart.map((c) => ({
              product_variant_id: c.variantId,
              qty: String(c.qty),
              modifier_ids: c.modifiers.map((m) => m.id),
              notes: c.notes.trim() || undefined,
            })),
          },
          makeIdemKey("web-pos-ord"),
        );
        targetOrder = created.data;
        payIdemKey = makeIdemKey("web-pos-pay");
        paidParts = 0;
        setPendingOrder({ order: targetOrder, payIdemKey, paidParts });
      }

      if (payments.length > 1) {
        const srvTotal = Math.round(Number(targetOrder.total_amount));
        const legSum = payments.reduce((a, p) => a + Math.round(Number(p.amount)), 0);
        if (legSum !== srvTotal) {
          throw new Error(
            `Total split bayar (Rp ${legSum.toLocaleString("id-ID")}) berbeda dari tagihan server (Rp ${srvTotal.toLocaleString("id-ID")}). Silakan buka ulang dialog bayar.`,
          );
        }
      }

      for (let i = paidParts; i < payments.length; i += 1) {
        const p = payments[i];
        const amt = payments.length === 1 && p.paymentKind === "FULL" ? targetOrder.total_amount : p.amount;
        await addOrderPayment(
          auth,
          targetOrder.id,
          {
            payment_method_id: p.paymentMethodId,
            payment_kind: p.paymentKind,
            amount: amt,
            cashier_shift_id: activeShift?.id,
            counter_confirmed: p.counterConfirmed,
          },
          payments.length === 1 ? payIdemKey : `${payIdemKey}-part-${i}`,
        );
        paidParts = i + 1;
        setPendingOrder({ order: targetOrder, payIdemKey, paidParts });
      }

      const detail = await getOrderDetail(auth, targetOrder.id);
      setLastPaymentMethodName(payments.map((p) => p.paymentMethodName).filter(Boolean).join(" + "));
      setReceiptOrder(detail.data);
      setPendingOrder(null);
      setCart([]);
      setPromoCode("");
      setSelectedCustomer(null);
      resetDeliveryFields();
      setProductionStartDate("");
      setCheckoutOpen(false);
      setPreviewPm(null);
      setFeedback({ kind: "success", text: `Transaksi ${detail.data.order_no} berhasil diselesaikan.` });
      void loadCatalog();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Pembayaran gagal; ulangi tanpa duplikasi pesanan.",
      });
    } finally {
      setBusy(false);
    }
  }, [
    auth, outletId, activeShift, selectedCustomer, fulfillmentType, deliveryZoneId, courierId,
    driverName, driverPhone, trackingRef, deliveryAddress, orderType, pickupDate, servingTime,
    productionStartDate, tenantTz, promoCode, promoValid, cart, pendingOrder, setPendingOrder,
    setBusy, setFeedback, setLastPaymentMethodName, setReceiptOrder, setCart, setPromoCode,
    setSelectedCustomer, setProductionStartDate, setCheckoutOpen, setPreviewPm,
    resetDeliveryFields, loadCatalog,
  ]);
}
