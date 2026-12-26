"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { tenantRequest } from "@/lib/api-client";
import { addDaysToIsoDate, getLocalTodayIso } from "@/lib/date-utils";
import type { MasterRefItem, ProductDto, ProductVariantDto } from "@/lib/f3-api";
import {
  addOrderPayment,
  createOrder,
  getOrderDetail,
  listPoQuotas,
  listShifts,
  makeIdemKey,
  type CashierShift,
  type OrderRecord,
} from "@/lib/f5-api";
import { listPromotions, type PromotionRecord } from "@/lib/f6b-api";
import {
  getPosTenantProfile,
  listPosCategories,
  listPosDeliveryZones,
  listPosOutlets,
  listPosPaymentMethods,
  listPosProducts,
  loadProductModifierGroups,
  type PosDeliveryZoneOption,
  type PosOutletOption,
  type PosPaymentMethodOption,
  type PosTenantProfile,
  type ProductModifierGroupWithItems,
} from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  buildCartLineKey,
  computeLineUnitScaled,
  computePosPricing,
  loadHeldCarts,
  parseDecimalToScaled,
  publishDisplayState,
  saveHeldCarts,
  scaledToDecimalString,
  validatePromoForCart,
  type HeldCart,
  type PosCartLine,
  type PosCartModifier,
} from "./pos-utils";

const PAGE_SIZE = 24;
const EMPTY_PROFILE: PosTenantProfile = {
  business_name: "",
  slug: "",
  tax_enabled: false,
  tax_rate_pct: "0",
  service_charge_pct: "0",
};

export function usePosSession() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const hydrate = useTenantContextStore((s) => s.hydrate);

  const [hydrated, setHydrated] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [tenantProfile, setTenantProfile] = useState<PosTenantProfile>(EMPTY_PROFILE);
  const [outlets, setOutlets] = useState<PosOutletOption[]>([]);
  const [outletId, setOutletId] = useState("");
  const [categories, setCategories] = useState<MasterRefItem[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PosPaymentMethodOption[]>([]);
  const [deliveryZones, setDeliveryZones] = useState<PosDeliveryZoneOption[]>([]);
  const [openShifts, setOpenShifts] = useState<CashierShift[]>([]);
  const [activePromos, setActivePromos] = useState<PromotionRecord[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [orderType, setOrderType] = useState<"WALK_IN" | "PRE_ORDER">("WALK_IN");
  const [fulfillmentType, setFulfillmentType] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [pickupDate, setPickupDate] = useState(() => addDaysToIsoDate(getLocalTodayIso(), 1));
  const [deliveryZoneId, setDeliveryZoneId] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [poQuotaInfo, setPoQuotaInfo] = useState<{ remaining: number; limit: number } | null>(null);
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [promoCode, setPromoCode] = useState("");
  const [pendingOrder, setPendingOrder] = useState<{ order: OrderRecord; payIdemKey: string; paidParts: number } | null>(null);
  const [lastPaymentMethodName, setLastPaymentMethodName] = useState("");
  const [detailProduct, setDetailProduct] = useState<ProductDto | null>(null);
  const [modPick, setModPick] = useState<{ product: ProductDto; variant: ProductVariantDto; groups: ProductModifierGroupWithItems[] } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => { hydrate(); setHydrated(true); }, [hydrate]);
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const auth = useMemo(() => (token && tenantId ? { token, tenantId } : null), [token, tenantId]);

  const loadMetadata = useCallback(async () => {
    if (!hydrated) return;
    if (!auth) { setMetaLoading(false); setCatalogLoading(false); return; }
    setMetaLoading(true);
    setLoadError(null);
    try {
      const [meRes, pmRes, oRes, sRes, profRes, promoRes, catRes] = await Promise.all([
        tenantRequest<{ user?: { id?: string } }>("/auth/me", { method: "GET" }, auth),
        listPosPaymentMethods(auth),
        listPosOutlets(auth),
        listShifts(auth, { status: "OPEN" }),
        getPosTenantProfile(auth),
        listPromotions(auth, true),
        listPosCategories(auth),
      ]);
      setCurrentUserId(meRes.data?.user?.id ?? null);
      setPaymentMethods(pmRes.data ?? []);
      const oList = oRes.data ?? [];
      setOutlets(oList);
      setOutletId((prev) => (prev && oList.some((o) => o.id === prev) ? prev : oList[0]?.id ?? ""));
      setOpenShifts(sRes.data ?? []);
      if (profRes.data) setTenantProfile(profRes.data);
      setActivePromos(promoRes.data ?? []);
      setCategories(catRes.data ?? []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Gagal memuat data operasional POS.");
    } finally {
      setMetaLoading(false);
    }
  }, [hydrated, auth]);

  const loadCatalog = useCallback(async () => {
    if (!hydrated || !auth || !outletId) return;
    setCatalogLoading(true);
    try {
      const res = await listPosProducts(auth, {
        page, perPage: PAGE_SIZE, q: debouncedSearch, categoryId: categoryId || undefined,
        fulfillmentMode: orderType, outletId, inStockOnly: orderType === "WALK_IN" ? inStockOnly : false,
      });
      setProducts(res.data ?? []);
      const tot = res.meta?.total ?? (res.data?.length ?? 0);
      setTotalCount(tot);
      setTotalPages(Math.max(1, Math.ceil(tot / PAGE_SIZE)));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Gagal memuat katalog produk POS.");
    } finally {
      setCatalogLoading(false);
    }
  }, [hydrated, auth, outletId, page, debouncedSearch, categoryId, orderType, inStockOnly]);

  useEffect(() => { void loadMetadata(); }, [loadMetadata]);
  useEffect(() => { void loadCatalog(); }, [loadCatalog]);

  useEffect(() => {
    if (!auth || !outletId) return;
    setHeldCarts(loadHeldCarts(auth.tenantId, outletId));
    listPosDeliveryZones(auth, outletId).then((res) => setDeliveryZones(res.data ?? [])).catch(() => setDeliveryZones([]));
  }, [auth, outletId]);

  const activeOutlet = outlets.find((o) => o.id === outletId) ?? null;

  useEffect(() => {
    if (!auth || !outletId || orderType !== "PRE_ORDER" || !pickupDate) { setPoQuotaInfo(null); return; }
    listPoQuotas(auth, { outletId, dateFrom: pickupDate, dateTo: pickupDate, page: 1, perPage: 1 })
      .then((res) => {
        const row = (res.data ?? [])[0];
        if (row) setPoQuotaInfo({ remaining: row.quota_available, limit: row.quota_limit });
        else if (activeOutlet) setPoQuotaInfo({ remaining: activeOutlet.daily_po_quota, limit: activeOutlet.daily_po_quota });
      })
      .catch(() => setPoQuotaInfo(null));
  }, [auth, outletId, orderType, pickupDate, activeOutlet]);

  // P0 #3: Bind activeShift strictly to active outlet & current cashier.
  const activeShift =
    openShifts.find((s) => s.status === "OPEN" && s.outlet_id === outletId && (!currentUserId || s.cashier_user_id === currentUserId)) ?? null;

  const subtotalRaw = cart.reduce((acc, l) => acc + computeLineUnitScaled(l) * BigInt(l.qty), BigInt(0));
  const matchedPromo = activePromos.find((p) => p.code.toUpperCase() === promoCode.trim().toUpperCase());
  const promoCheck = validatePromoForCart(matchedPromo, promoCode, subtotalRaw, getLocalTodayIso());
  const selectedZone = fulfillmentType === "DELIVERY" ? deliveryZones.find((z) => z.id === deliveryZoneId) : undefined;
  const pricing = computePosPricing({
    lines: cart, promo: promoCheck.matched, promoValid: promoCheck.valid,
    deliveryFeeRaw: selectedZone?.flat_fee ?? "0", taxEnabled: tenantProfile.tax_enabled,
    taxRatePctRaw: tenantProfile.tax_rate_pct, serviceChargePctRaw: tenantProfile.service_charge_pct,
  });
  const totalItems = cart.reduce((acc, it) => acc + it.qty, 0);
  const totalQuotaWeight = cart.reduce((acc, it) => acc + it.qty * it.poQuotaWeight, 0);
  const qtyByVariant = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cart) map.set(c.variantId, (map.get(c.variantId) ?? 0) + c.qty);
    return map;
  }, [cart]);
  const effectiveTotalScaled = pendingOrder ? parseDecimalToScaled(pendingOrder.order.total_amount) : pricing.total;

  useEffect(() => {
    if (!tenantProfile.business_name && !activeOutlet) return;
    publishDisplayState({
      tenantName: tenantProfile.business_name || "Craftelist POS",
      outletName: activeOutlet?.name ?? "",
      mode: receiptOrder ? "RECEIPT" : checkoutOpen ? "PAYMENT" : cart.length > 0 ? "CART" : "IDLE",
      orderType,
      lines: cart.map((c) => ({
        name: c.name, qty: c.qty, imageUrl: c.imageUrl, modifiers: c.modifiers.map((m) => m.name),
        lineTotal: scaledToDecimalString(computeLineUnitScaled(c) * BigInt(c.qty)),
      })),
      subtotal: scaledToDecimalString(pricing.subtotal), discount: scaledToDecimalString(pricing.discount),
      deliveryFee: scaledToDecimalString(pricing.deliveryFee), serviceCharge: scaledToDecimalString(pricing.serviceCharge),
      tax: scaledToDecimalString(pricing.tax), total: scaledToDecimalString(effectiveTotalScaled),
      orderNo: receiptOrder?.order_no ?? pendingOrder?.order.order_no,
      queueLabel: receiptOrder?.queue_label, estimatedReadyAt: receiptOrder?.estimated_ready_at,
      updatedAt: new Date().toISOString(),
    });
  }, [tenantProfile.business_name, activeOutlet, receiptOrder, checkoutOpen, cart, orderType, pricing, effectiveTotalScaled, pendingOrder]);

  const appendCartLine = useCallback((product: ProductDto, variant: ProductVariantDto, modifiers: PosCartModifier[], notes: string) => {
    const lineKey = buildCartLineKey(variant.id, modifiers.map((m) => m.id));
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.lineKey === lineKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1, notes: notes || next[idx].notes };
        return next;
      }
      return [...prev, {
        lineKey, productId: product.id, variantId: variant.id, sku: variant.sku_code,
        name: `${product.name} — ${variant.name}`, imageUrl: product.image_public_url,
        unitPrice: variant.selling_price, prepTimeMinutes: variant.prep_time_minutes ?? 0,
        poQuotaWeight: variant.po_quota_weight, qty: 1, notes, modifiers,
      }];
    });
    setFeedback({ kind: "success", text: `${product.name} (${variant.name}) ditambahkan ke keranjang.` });
  }, []);

  const handleQuickAdd = useCallback(async (product: ProductDto, variant: ProductVariantDto) => {
    if (!auth || pendingOrder) return;
    try {
      const groups = await loadProductModifierGroups(auth, product.id);
      if (groups.length > 0) { setModPick({ product, variant, groups }); return; }
    } catch {
      setFeedback({ kind: "error", text: "Gagal memeriksa opsi modifier produk." });
      return;
    }
    appendCartLine(product, variant, [], "");
  }, [auth, pendingOrder, appendCartLine]);

  const handleBarcodeEnter = useCallback(async (code: string) => {
    if (!auth || !outletId || pendingOrder) return;
    try {
      const res = await listPosProducts(auth, { barcode: code, outletId, fulfillmentMode: orderType, page: 1, perPage: 5 });
      const matched = (res.data ?? []).find((p) => p.variants.length > 0);
      if (!matched) { setFeedback({ kind: "error", text: `Barcode/SKU "${code}" tidak ditemukan.` }); return; }
      await handleQuickAdd(matched, matched.variants[0]);
      setSearch("");
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mencari barcode." });
    }
  }, [auth, outletId, orderType, pendingOrder, handleQuickAdd]);

  const handleHoldCart = useCallback(() => {
    if (!auth || !outletId || cart.length === 0 || pendingOrder) return;
    const label = `${cart[0].name.slice(0, 24)}${cart.length > 1 ? ` +${cart.length - 1}` : ""}`;
    const entry: HeldCart = {
      id: makeIdemKey("held"), label, savedAt: new Date().toISOString(),
      orderType, fulfillmentType, pickupDate, promoCode, deliveryZoneId, deliveryAddress, lines: cart,
    };
    const next = [entry, ...heldCarts];
    setHeldCarts(next);
    saveHeldCarts(auth.tenantId, outletId, next);
    setCart([]); setPromoCode(""); setDeliveryAddress("");
    setFeedback({ kind: "success", text: `Keranjang "${label}" diparkir.` });
  }, [auth, outletId, cart, pendingOrder, orderType, fulfillmentType, pickupDate, promoCode, deliveryZoneId, deliveryAddress, heldCarts]);

  const recallHeldCart = useCallback((id: string) => {
    if (!auth || !outletId || pendingOrder) return;
    const found = heldCarts.find((h) => h.id === id);
    if (!found) return;
    setOrderType(found.orderType); setFulfillmentType(found.fulfillmentType); setPickupDate(found.pickupDate);
    setPromoCode(found.promoCode); setDeliveryZoneId(found.deliveryZoneId); setDeliveryAddress(found.deliveryAddress);
    setCart(found.lines);
    const rest = heldCarts.filter((h) => h.id !== id);
    setHeldCarts(rest); saveHeldCarts(auth.tenantId, outletId, rest);
  }, [auth, outletId, pendingOrder, heldCarts]);

  const deleteHeldCart = useCallback((id: string) => {
    if (!auth || !outletId) return;
    const rest = heldCarts.filter((h) => h.id !== id);
    setHeldCarts(rest); saveHeldCarts(auth.tenantId, outletId, rest);
  }, [auth, outletId, heldCarts]);

  const handleCheckout = useCallback(async (payments: Array<{ paymentMethodId: string; paymentKind: "FULL" | "DEPOSIT_DP" | "BALANCE_SETTLEMENT"; amount: string; paymentMethodName: string }>) => {
    if (!auth || !outletId || payments.length === 0) return;
    setBusy(true); setFeedback(null);
    try {
      let targetOrder = pendingOrder?.order ?? null;
      let payIdemKey = pendingOrder?.payIdemKey ?? makeIdemKey("web-pos-pay");
      let paidParts = pendingOrder?.paidParts ?? 0;
      if (!targetOrder) {
        const created = await createOrder(auth, {
          outlet_id: outletId, cashier_shift_id: activeShift?.id,
          delivery_zone_id: fulfillmentType === "DELIVERY" ? deliveryZoneId : undefined,
          channel: "WEB_POS", order_type: orderType, fulfillment_type: fulfillmentType,
          pickup_date: orderType === "PRE_ORDER" ? pickupDate : undefined,
          delivery_address: fulfillmentType === "DELIVERY" ? deliveryAddress.trim() || undefined : undefined,
          promo_code: promoCode.trim() && promoCheck.valid ? promoCode.trim() : undefined,
          items: cart.map((c) => ({ product_variant_id: c.variantId, qty: String(c.qty), modifier_ids: c.modifiers.map((m) => m.id), notes: c.notes.trim() || undefined })),
        }, makeIdemKey("web-pos-ord"));
        targetOrder = created.data;
        payIdemKey = makeIdemKey("web-pos-pay");
        paidParts = 0;
        setPendingOrder({ order: targetOrder, payIdemKey, paidParts });
      }
      for (let i = paidParts; i < payments.length; i += 1) {
        const p = payments[i];
        const amt = payments.length === 1 && p.paymentKind === "FULL" ? targetOrder.total_amount : p.amount;
        await addOrderPayment(
          auth, targetOrder.id,
          { payment_method_id: p.paymentMethodId, payment_kind: p.paymentKind, amount: amt },
          payments.length === 1 ? payIdemKey : `${payIdemKey}-part-${i}`,
        );
        paidParts = i + 1;
        setPendingOrder({ order: targetOrder, payIdemKey, paidParts });
      }
      const detail = await getOrderDetail(auth, targetOrder.id);
      setLastPaymentMethodName(payments.map((p) => p.paymentMethodName).filter(Boolean).join(" + "));
      setReceiptOrder(detail.data);
      setPendingOrder(null); setCart([]); setPromoCode(""); setDeliveryAddress(""); setCheckoutOpen(false);
      setFeedback({ kind: "success", text: `Transaksi ${detail.data.order_no} berhasil diselesaikan.` });
      void loadCatalog();
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Pembayaran gagal; ulangi tanpa duplikasi pesanan." });
    } finally {
      setBusy(false);
    }
  }, [auth, outletId, pendingOrder, activeShift, fulfillmentType, deliveryZoneId, orderType, pickupDate, deliveryAddress, promoCode, promoCheck.valid, cart, loadCatalog]);

  return {
    hydrated, auth, tenantProfile, outlets, outletId, setOutletId, activeOutlet, categories,
    paymentMethods, deliveryZones, activeShift, products, page, setPage, totalPages, totalCount,
    search, setSearch, categoryId, setCategoryId, inStockOnly, setInStockOnly, orderType, setOrderType,
    fulfillmentType, setFulfillmentType, pickupDate, setPickupDate, deliveryZoneId, setDeliveryZoneId,
    deliveryAddress, setDeliveryAddress, poQuotaInfo, cart, setCart, heldCarts, promoCode, setPromoCode,
    promoCheck, pricing, totalItems, totalQuotaWeight, qtyByVariant, effectiveTotalScaled, pendingOrder,
    lastPaymentMethodName, detailProduct, setDetailProduct, modPick, setModPick, checkoutOpen, setCheckoutOpen,
    receiptOrder, setReceiptOrder, metaLoading, catalogLoading, busy, loadError, feedback, setFeedback,
    loadMetadata, loadCatalog, appendCartLine, handleQuickAdd, handleBarcodeEnter, handleHoldCart,
    recallHeldCart, deleteHeldCart, handleCheckout,
  };
}
