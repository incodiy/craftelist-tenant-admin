"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tenantRequest } from "@/lib/api-client";
import type { AuthMePayload } from "@/lib/auth-flow";
import { addDaysToIsoDate } from "@/lib/date-utils";
import { listRecipes, type MasterRefItem, type ModifierDto, type ModifierGroupDto } from "@/lib/f3-api";
import { listPoQuotas, listShifts, makeIdemKey, type CashierShift, type OrderRecord } from "@/lib/f5-api";
import { listPromotions, type PromotionRecord } from "@/lib/f6b-api";
import {
  fetchModifierCatalog, getPosTenantProfile, listPosCategories, listPosCouriers,
  listPosDeliveryZones, listPosOutlets, listPosPaymentMethods, listPosProducts,
  loadProductModifierGroups, type PosCourierOption, type PosCustomerOption,
  type PosDeliveryZoneOption, type PosOutletOption, type PosPaymentMethodOption,
  type PosProductDto, type PosTenantProfile, type ProductModifierGroupWithItems,
} from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  buildCartLineKey, computeLineUnitScaled, computePoScheduleDefaults, computePosPricing,
  getTodayIsoInTimezone, isWalkInStockExceeded, loadDisplayOpenMode, loadHeldCarts,
  parseDecimalToScaled, resolvePreviewDeliveryFee, saveDisplayOpenMode, saveHeldCarts,
  validatePromoForCart, type DisplayOpenMode, type HeldCart, type PosCartLine,
  type PosCartModifier,
} from "./pos-utils";
import { usePosCheckout } from "./usePosCheckout";
import { usePosDisplaySync } from "./usePosDisplaySync";
import { usePosRevalidation } from "./usePosRevalidation";

const PAGE_SIZE = 24;
const MODIFIER_CACHE_TTL_MS = 5 * 60_000;
const EMPTY_PROFILE: PosTenantProfile = {
  business_name: "", slug: "", timezone: "Asia/Jakarta", tax_enabled: false,
  tax_rate_pct: "0", service_charge_pct: "0",
};

type PosVariant = PosProductDto["variants"][number];

export function usePosSession() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const globalOutletId = useTenantContextStore((s) => s.activeOutletId);
  const setGlobalOutletId = useTenantContextStore((s) => s.setActiveOutlet);
  const hydrate = useTenantContextStore((s) => s.hydrate);

  const [hydrated, setHydrated] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState("");
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [tenantProfile, setTenantProfile] = useState<PosTenantProfile>(EMPTY_PROFILE);
  const [outlets, setOutlets] = useState<PosOutletOption[]>([]);
  const [outletId, setOutletId] = useState("");
  const [pendingOutletSwitchId, setPendingOutletSwitchId] = useState<string | null>(null);
  const [categories, setCategories] = useState<MasterRefItem[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PosPaymentMethodOption[]>([]);
  const [deliveryZones, setDeliveryZones] = useState<PosDeliveryZoneOption[]>([]);
  const [couriers, setCouriers] = useState<PosCourierOption[]>([]);
  const [recipePrepByItem, setRecipePrepByItem] = useState<Map<string, number>>(new Map());
  const [openShifts, setOpenShifts] = useState<CashierShift[]>([]);
  const [activePromos, setActivePromos] = useState<PromotionRecord[]>([]);
  const [products, setProducts] = useState<PosProductDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [orderType, setOrderType] = useState<"WALK_IN" | "PRE_ORDER">("WALK_IN");
  const [fulfillmentType, setFulfillmentType] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [pickupDate, setPickupDate] = useState(() => addDaysToIsoDate(getTodayIsoInTimezone("Asia/Jakarta"), 1));
  const [productionStartDate, setProductionStartDate] = useState("");
  const [servingTime, setServingTime] = useState("09:00");
  const [deliveryZoneId, setDeliveryZoneId] = useState("");
  const [courierId, setCourierId] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [trackingRef, setTrackingRef] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<PosCustomerOption | null>(null);
  const [poQuotaInfo, setPoQuotaInfo] = useState<{ remaining: number; limit: number } | null>(null);
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [promoCode, setPromoCode] = useState("");
  const [pendingOrder, setPendingOrder] = useState<{ order: OrderRecord; payIdemKey: string; paidParts: number } | null>(null);
  const [lastPaymentMethodName, setLastPaymentMethodName] = useState("");
  const [previewPm, setPreviewPm] = useState<PosPaymentMethodOption | null>(null);
  const [displayOpenMode, setDisplayOpenMode] = useState<DisplayOpenMode>("window");
  const [detailProduct, setDetailProduct] = useState<PosProductDto | null>(null);
  const [modPick, setModPick] = useState<{ product: PosProductDto; variant: PosVariant; groups: ProductModifierGroupWithItems[] } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [quickOrdersOpen, setQuickOrdersOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refError, setRefError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const modCacheRef = useRef<{ tenantId: string; at: number; groups: ModifierGroupDto[]; modifiers: ModifierDto[] } | null>(null);
  const tenantTz = tenantProfile.timezone || "Asia/Jakarta";
  const todayIso = useMemo(() => getTodayIsoInTimezone(tenantTz), [tenantTz]);
  const auth = useMemo(() => (token && tenantId ? { token, tenantId } : null), [token, tenantId]);

  useEffect(() => {
    hydrate();
    setDisplayOpenMode(loadDisplayOpenMode());
    setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    setHydrated(true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, [hydrate]);

  const resetDeliveryFields = useCallback(() => {
    setDeliveryZoneId(""); setCourierId(""); setDriverName(""); setDriverPhone(""); setTrackingRef(""); setDeliveryAddress("");
  }, []);

  const applyOutletSwitch = useCallback((nextId: string, clearCart: boolean) => {
    setOutletId(nextId); setGlobalOutletId(nextId); setPage(1); resetDeliveryFields();
    if (clearCart) { setCart([]); setPendingOrder(null); setPromoCode(""); setSelectedCustomer(null); }
    setPendingOutletSwitchId(null);
  }, [setGlobalOutletId, resetDeliveryFields]);

  const requestOutletChange = useCallback((nextId: string) => {
    if (!nextId || nextId === outletId) return;
    if (cart.length > 0 || pendingOrder) { setPendingOutletSwitchId(nextId); return; }
    applyOutletSwitch(nextId, false);
  }, [outletId, cart.length, pendingOrder, applyOutletSwitch]);

  useEffect(() => {
    if (!globalOutletId || outlets.length === 0 || !outletId) return;
    if (outlets.some((o) => o.id === globalOutletId) && outletId !== globalOutletId) {
      if (cart.length > 0 || pendingOrder) setPendingOutletSwitchId((prev) => prev ?? globalOutletId);
      else applyOutletSwitch(globalOutletId, false);
    }
  }, [globalOutletId, outlets, outletId, cart.length, pendingOrder, applyOutletSwitch]);

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const toggleDisplayOpenMode = useCallback(() => {
    setDisplayOpenMode((prev) => { const next = prev === "window" ? "tab" : "window"; saveDisplayOpenMode(next); return next; });
  }, []);

  const loadMetadata = useCallback(async () => {
    if (!hydrated) return;
    if (!auth) { setMetaLoading(false); setCatalogLoading(false); return; }
    setMetaLoading(true); setLoadError(null);
    try {
      const [meRes, pmRes, oRes, sRes, profRes, promoRes, catRes] = await Promise.all([
        tenantRequest<AuthMePayload>("/auth/me", { method: "GET" }, auth),
        listPosPaymentMethods(auth), listPosOutlets(auth), listShifts(auth, { status: "OPEN" }),
        getPosTenantProfile(auth),
        listPromotions(auth, { isActive: true, eligibleNow: true, channel: "POS" }),
        listPosCategories(auth),
      ]);
      setCurrentUserId(meRes.data?.user_id ?? null);
      const activeMembership = meRes.data?.memberships?.find((m) => m.tenant_id === auth.tenantId);
      setUserRole(activeMembership?.role ?? "");
      setIsSuperadmin(Boolean(meRes.data?.is_superadmin));
      setPaymentMethods(pmRes.data ?? []);
      const oList = oRes.data ?? [];
      setOutlets(oList);
      const preferred = useTenantContextStore.getState().activeOutletId;
      setOutletId((prev) => (preferred && oList.some((o) => o.id === preferred) ? preferred : prev && oList.some((o) => o.id === prev) ? prev : oList.find((o) => o.is_open)?.id ?? oList[0]?.id ?? ""));
      setOpenShifts(sRes.data ?? []);
      if (profRes.data) setTenantProfile(profRes.data);
      setActivePromos(promoRes.data ?? []);
      setCategories(catRes.data ?? []);
      listRecipes(auth)
        .then((res) => {
          const map = new Map<string, number>();
          for (const r of res.data ?? []) if (r.is_active && (r.estimated_prep_minutes ?? 0) > 0) map.set(r.output_inventory_item_id, Math.max(map.get(r.output_inventory_item_id) ?? 0, r.estimated_prep_minutes ?? 0));
          setRecipePrepByItem(map);
        })
        .catch(() => setRecipePrepByItem(new Map()));
    } catch (err) { setLoadError(err instanceof Error ? err.message : "Gagal memuat data operasional POS."); }
    finally { setMetaLoading(false); }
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
      setTotalCount(tot); setTotalPages(Math.max(1, Math.ceil(tot / PAGE_SIZE)));
    } catch (err) { setLoadError(err instanceof Error ? err.message : "Gagal memuat katalog produk POS."); }
    finally { setCatalogLoading(false); }
  }, [hydrated, auth, outletId, page, debouncedSearch, categoryId, orderType, inStockOnly]);

  const loadOutletRefs = useCallback(async () => {
    if (!auth || !outletId) return;
    setHeldCarts(loadHeldCarts(auth.tenantId, outletId)); setRefError(null);
    const results = await Promise.allSettled([
      listPosDeliveryZones(auth, outletId),
      listPosCouriers(auth, outletId),
      listPromotions(auth, { isActive: true, eligibleNow: true, channel: "POS", outletId }),
    ]);
    const errs: string[] = [];
    if (results[0].status === "fulfilled") setDeliveryZones(results[0].value.data ?? []); else errs.push("zona pengiriman");
    if (results[1].status === "fulfilled") setCouriers(results[1].value.data ?? []); else errs.push("kurir");
    if (results[2].status === "fulfilled") setActivePromos(results[2].value.data ?? []); else errs.push("promo aktif");
    if (errs.length > 0) setRefError(`Gagal memuat referensi ${errs.join(", ")}. Coba muat ulang.`);
  }, [auth, outletId]);

  useEffect(() => { void loadMetadata(); }, [loadMetadata]);
  useEffect(() => { void loadCatalog(); }, [loadCatalog]);
  useEffect(() => { void loadOutletRefs(); }, [loadOutletRefs]);

  const activeOutlet = outlets.find((o) => o.id === outletId) ?? null;
  const poLeadHint = useMemo(() => {
    const d = computePoScheduleDefaults(cart, new Date(), tenantTz);
    return { maxLeadHours: d.maxLeadHours, maxPrepMinutes: d.maxPrepMinutes };
  }, [cart, tenantTz]);

  useEffect(() => {
    if (orderType !== "PRE_ORDER" || cart.length === 0) return;
    const def = computePoScheduleDefaults(cart, new Date(), tenantTz);
    setPickupDate((prev) => (prev >= def.servingDateIso ? prev : def.servingDateIso));
    setServingTime((prev) => prev || def.servingTimeLocal);
    setProductionStartDate((prev) => prev || def.productionStartDateIso);
  }, [orderType, cart, tenantTz]);

  useEffect(() => {
    if (!auth || !outletId || orderType !== "PRE_ORDER" || !pickupDate) { setPoQuotaInfo(null); return; }
    listPoQuotas(auth, { outletId, dateFrom: pickupDate, dateTo: pickupDate, page: 1, perPage: 1 })
      .then((res) => {
        const row = (res.data ?? [])[0];
        if (row) setPoQuotaInfo({ remaining: row.quota_available, limit: row.quota_limit });
        else if (activeOutlet) setPoQuotaInfo({ remaining: activeOutlet.daily_po_quota, limit: activeOutlet.daily_po_quota });
      })
      .catch((err) => { setPoQuotaInfo(null); setRefError(err instanceof Error ? `Kuota PO: ${err.message}` : "Gagal memuat kuota PO harian."); });
  }, [auth, outletId, orderType, pickupDate, activeOutlet]);

  const activeShift = openShifts.find((s) => s.status === "OPEN" && s.outlet_id === outletId && (!currentUserId || s.cashier_user_id === currentUserId)) ?? null;
  const subtotalRaw = cart.reduce((acc, l) => acc + computeLineUnitScaled(l) * BigInt(l.qty), BigInt(0));
  const totalItems = cart.reduce((acc, it) => acc + it.qty, 0);
  const matchedPromo = activePromos.find((p) => p.code.toUpperCase() === promoCode.trim().toUpperCase());
  const promoCheck = validatePromoForCart(matchedPromo, promoCode, subtotalRaw, todayIso, totalItems);
  const selectedZone = fulfillmentType === "DELIVERY" ? deliveryZones.find((z) => z.id === deliveryZoneId) : undefined;
  const selectedCourier = fulfillmentType === "DELIVERY" ? couriers.find((c) => c.id === courierId) : undefined;
  const effectiveDeliveryFee = fulfillmentType === "DELIVERY" ? resolvePreviewDeliveryFee(selectedZone?.flat_fee, selectedCourier?.default_fee) : "0";
  const pricing = computePosPricing({
    lines: cart, promo: promoCheck.matched, promoValid: promoCheck.valid, deliveryFeeRaw: effectiveDeliveryFee,
    taxEnabled: tenantProfile.tax_enabled, taxRatePctRaw: tenantProfile.tax_rate_pct, serviceChargePctRaw: tenantProfile.service_charge_pct,
  });
  const totalQuotaWeight = cart.reduce((acc, it) => acc + it.qty * it.poQuotaWeight, 0);
  const qtyByVariant = useMemo(() => { const m = new Map<string, number>(); for (const c of cart) m.set(c.variantId, (m.get(c.variantId) ?? 0) + c.qty); return m; }, [cart]);
  const effectiveTotalScaled = pendingOrder ? parseDecimalToScaled(pendingOrder.order.total_amount) : pricing.total;

  const canCheckout = isOnline && (Boolean(pendingOrder) || (cart.length > 0 && Boolean(activeShift)
    && !(orderType === "WALK_IN" && activeOutlet && !activeOutlet.is_open)
    && !(orderType === "PRE_ORDER" && poQuotaInfo !== null && totalQuotaWeight > poQuotaInfo.remaining)
    && !(orderType === "PRE_ORDER" && Boolean(productionStartDate && pickupDate && productionStartDate > pickupDate))
    && !(fulfillmentType === "DELIVERY" && !deliveryZoneId && !courierId)));

  usePosDisplaySync({ tenantProfile, activeOutlet, tenantTz, receiptOrder, checkoutOpen, cart, orderType, pricing, effectiveTotalScaled, pendingOrderNo: pendingOrder?.order.order_no, previewPm });

  const getCachedModifierCatalog = useCallback(async () => {
    if (!auth) return undefined;
    const cached = modCacheRef.current;
    if (cached && cached.tenantId === auth.tenantId && Date.now() - cached.at < MODIFIER_CACHE_TTL_MS) return { groups: cached.groups, modifiers: cached.modifiers };
    const fresh = await fetchModifierCatalog(auth);
    modCacheRef.current = { tenantId: auth.tenantId, at: Date.now(), ...fresh };
    return fresh;
  }, [auth]);

  const appendCartLine = useCallback((product: PosProductDto, variant: PosVariant, modifiers: PosCartModifier[], notes: string) => {
    const lineKey = buildCartLineKey(variant.id, modifiers.map((m) => m.id));
    let blockedMsg: string | null = null;
    setCart((prev) => {
      const inCartQty = prev.filter((c) => c.variantId === variant.id).reduce((s, c) => s + c.qty, 0);
      if (isWalkInStockExceeded(orderType, variant.available_qty, inCartQty)) {
        const availText = variant.available_qty ? Math.floor(Number(variant.available_qty)) : inCartQty;
        blockedMsg = `Stok ${product.name} (${variant.name}) hanya tersedia ${availText} — batas stok tercapai.`;
        return prev;
      }
      const idx = prev.findIndex((c) => c.lineKey === lineKey);
      if (idx >= 0) { const next = [...prev]; next[idx] = { ...next[idx], qty: next[idx].qty + 1, availableQty: variant.available_qty, notes: notes || next[idx].notes }; return next; }
      return [...prev, { lineKey, productId: product.id, variantId: variant.id, sku: variant.sku_code, name: `${product.name} — ${variant.name}`, imageUrl: product.image_public_url, unitPrice: variant.selling_price, productFulfillmentMode: variant.product_fulfillment_mode, availableQty: variant.available_qty, prepTimeMinutes: variant.prep_time_minutes ?? 0, poLeadTimeHours: variant.po_lead_time_hours ?? 0, recipePrepMinutes: recipePrepByItem.get(variant.linked_inventory_item_id) ?? 0, poQuotaWeight: variant.po_quota_weight, qty: 1, notes, modifiers }];
    });
    if (blockedMsg) setFeedback({ kind: "error", text: blockedMsg });
    else setFeedback({ kind: "success", text: `${product.name} (${variant.name}) ditambahkan ke keranjang.` });
  }, [recipePrepByItem, orderType]);

  const updateCartQty = useCallback((idx: number, delta: number) => {
    let blockedMsg: string | null = null;
    setCart((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      if (delta > 0 && orderType === "WALK_IN") {
        const inCartQty = prev.filter((c) => c.variantId === target.variantId).reduce((s, c) => s + c.qty, 0);
        if (isWalkInStockExceeded(orderType, target.availableQty, inCartQty)) {
          blockedMsg = `Stok ${target.name} hanya tersedia ${target.availableQty ? Math.floor(Number(target.availableQty)) : inCartQty}.`;
          return prev;
        }
      }
      return target.qty + delta <= 0 ? prev.filter((_, i) => i !== idx) : prev.map((it, i) => (i === idx ? { ...it, qty: it.qty + delta } : it));
    });
    if (blockedMsg) setFeedback({ kind: "error", text: blockedMsg });
  }, [orderType]);

  const handleDecrementVariant = useCallback((variantId: string) => {
    if (pendingOrder) return;
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((c) => c.variantId === variantId);
      if (idx < 0) return prev;
      const realIdx = prev.length - 1 - idx;
      return prev[realIdx].qty <= 1 ? prev.filter((_, i) => i !== realIdx) : prev.map((it, i) => (i === realIdx ? { ...it, qty: it.qty - 1 } : it));
    });
  }, [pendingOrder]);

  const handleQuickAdd = useCallback(async (product: PosProductDto, variant: PosVariant) => {
    if (!auth || pendingOrder) return;
    try {
      const catalog = await getCachedModifierCatalog();
      const groups = await loadProductModifierGroups(auth, product.id, catalog);
      if (groups.length > 0) { setModPick({ product, variant, groups }); return; }
    } catch { setFeedback({ kind: "error", text: "Gagal memeriksa opsi modifier produk." }); return; }
    appendCartLine(product, variant, [], "");
  }, [auth, pendingOrder, getCachedModifierCatalog, appendCartLine]);

  const handleBarcodeEnter = useCallback(async (code: string) => {
    if (!auth || !outletId || pendingOrder) return;
    try {
      const res = await listPosProducts(auth, { barcode: code, outletId, fulfillmentMode: orderType, page: 1, perPage: 5 });
      const matched = (res.data ?? []).find((p) => p.variants.length > 0);
      if (!matched) { setFeedback({ kind: "error", text: `Barcode/SKU "${code}" tidak ditemukan.` }); return; }
      await handleQuickAdd(matched, matched.variants[0]); setSearch("");
    } catch (err) { setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mencari barcode." }); }
  }, [auth, outletId, orderType, pendingOrder, handleQuickAdd]);

  const handleCourierChange = useCallback((id: string) => {
    setCourierId(id);
    const c = couriers.find((x) => x.id === id);
    if (c?.contact_name && !driverName) setDriverName(c.contact_name);
    if (c?.contact_phone && !driverPhone) setDriverPhone(c.contact_phone);
  }, [couriers, driverName, driverPhone]);

  const handleHoldCart = useCallback(() => {
    if (!auth || !outletId || cart.length === 0 || pendingOrder) return;
    const label = `${cart[0].name.slice(0, 24)}${cart.length > 1 ? ` +${cart.length - 1}` : ""}`;
    const entry: HeldCart = { id: makeIdemKey("held"), label, savedAt: new Date().toISOString(), orderType, fulfillmentType, pickupDate, productionStartDate, servingTime, courierId, promoCode, deliveryZoneId, deliveryAddress, lines: cart };
    const next = [entry, ...heldCarts];
    setHeldCarts(next); saveHeldCarts(auth.tenantId, outletId, next);
    setCart([]); setPromoCode(""); setSelectedCustomer(null); resetDeliveryFields();
    setFeedback({ kind: "success", text: `Keranjang "${label}" diparkir.` });
  }, [auth, outletId, cart, pendingOrder, orderType, fulfillmentType, pickupDate, productionStartDate, servingTime, courierId, promoCode, deliveryZoneId, deliveryAddress, heldCarts, resetDeliveryFields]);

  const deleteHeldCart = useCallback((id: string) => {
    if (!auth || !outletId) return;
    const rest = heldCarts.filter((h) => h.id !== id);
    setHeldCarts(rest); saveHeldCarts(auth.tenantId, outletId, rest);
  }, [auth, outletId, heldCarts]);

  const reval = usePosRevalidation({
    auth, outletId, orderType, cart, setCart, setOrderType, setOutletId, setPage,
    onSyncGlobalOutlet: setGlobalOutletId, onResetDelivery: resetDeliveryFields, onHoldCurrentCart: handleHoldCart,
    onApplyHeldMetadata: (hc) => { setFulfillmentType(hc.fulfillmentType); setPickupDate(hc.pickupDate >= todayIso ? hc.pickupDate : todayIso); setProductionStartDate(hc.productionStartDate ?? ""); setServingTime(hc.servingTime ?? "09:00"); setCourierId(hc.courierId ?? ""); setPromoCode(hc.promoCode); setDeliveryZoneId(hc.deliveryZoneId); setDeliveryAddress(hc.deliveryAddress); },
    onRemoveHeldEntry: deleteHeldCart, onFeedback: setFeedback,
  });

  const recallHeldCart = useCallback((id: string) => {
    if (!auth || !outletId || pendingOrder) return;
    const found = heldCarts.find((h) => h.id === id);
    if (found) reval.requestRecallHeld(found);
  }, [auth, outletId, pendingOrder, heldCarts, reval]);

  const handleCheckout = usePosCheckout({
    auth, outletId, activeShift, selectedCustomer, fulfillmentType, deliveryZoneId, courierId,
    driverName, driverPhone, trackingRef, deliveryAddress, orderType, pickupDate, servingTime,
    productionStartDate, tenantTz, promoCode, promoValid: promoCheck.valid, cart, pendingOrder,
    setPendingOrder, setBusy, setFeedback, setLastPaymentMethodName, setReceiptOrder, setCart,
    setPromoCode, setSelectedCustomer, setProductionStartDate, setCheckoutOpen, setPreviewPm,
    resetDeliveryFields, loadCatalog,
  });

  return {
    hydrated, isOnline, auth, userRole, isSuperadmin, tenantTz, todayIso, tenantProfile, outlets,
    outletId, activeOutlet, pendingOutletSwitchId, setPendingOutletSwitchId, requestOutletChange,
    applyOutletSwitch, categories, paymentMethods, deliveryZones, couriers, activePromos, activeShift,
    products, page, setPage, totalPages, totalCount, search, setSearch, categoryId, setCategoryId,
    inStockOnly, setInStockOnly, orderType, requestOrderTypeChange: reval.requestOrderTypeChange,
    fulfillmentType, setFulfillmentType, pickupDate, setPickupDate, productionStartDate,
    setProductionStartDate, servingTime, setServingTime, poLeadHint, deliveryZoneId, setDeliveryZoneId,
    courierId, handleCourierChange, driverName, setDriverName, driverPhone, setDriverPhone,
    trackingRef, setTrackingRef, deliveryAddress, setDeliveryAddress, selectedCustomer,
    setSelectedCustomer, poQuotaInfo, cart, setCart, updateCartQty, heldCarts, promoCode,
    setPromoCode, promoCheck, pricing, totalItems, totalQuotaWeight, qtyByVariant,
    effectiveTotalScaled, canCheckout, pendingOrder, lastPaymentMethodName, setPreviewPm,
    displayOpenMode, toggleDisplayOpenMode, detailProduct, setDetailProduct, modPick, setModPick,
    checkoutOpen, setCheckoutOpen, shortcutsOpen, setShortcutsOpen, quickOrdersOpen,
    setQuickOrdersOpen, receiptOrder, setReceiptOrder, conflictState: reval.conflictState,
    setConflictState: reval.setConflictState, confirmAutoAdjust: reval.confirmAutoAdjust,
    confirmHoldAndClear: reval.confirmHoldAndClear, metaLoading, catalogLoading, busy,
    loadError, refError, feedback, setFeedback, loadMetadata, loadCatalog, loadOutletRefs,
    appendCartLine, handleQuickAdd, handleDecrementVariant, handleBarcodeEnter,
    handleHoldCart, recallHeldCart, deleteHeldCart, handleCheckout,
  };
}
