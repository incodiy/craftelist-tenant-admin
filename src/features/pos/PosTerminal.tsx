"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import {
  addOrderPayment,
  createOrder,
  getOrderDetail,
  listShifts,
  makeIdemKey,
  type CashierShift,
  type OrderRecord,
} from "@/lib/f5-api";
import { computeOrderPreview, listPromotions, type PromotionRecord } from "@/lib/f6b-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { PosCartPanel, type CartLine } from "./PosCartPanel";
import {
  PosPaymentSheet,
  PosReceiptPreview,
  type PaymentMethodOption,
} from "./PosPaymentSheet";

interface ProductVariantRow {
  id: string;
  sku_code: string;
  name: string;
  selling_price: string;
  is_active: boolean;
}

interface ProductRow {
  id: string;
  name: string;
  variants?: ProductVariantRow[];
}

interface OutletOption {
  id: string;
  name: string;
}

interface TenantTaxProfile {
  tax_enabled: boolean;
  tax_rate_pct: string;
  service_charge_pct: string;
}

export function PosTerminal() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const hydrate = useTenantContextStore((s) => s.hydrate);
  const searchRef = useRef<HTMLInputElement>(null);

  const [hydrated, setHydrated] = useState(false);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [outletId, setOutletId] = useState("");
  const [activeShift, setActiveShift] = useState<CashierShift | null>(null);
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState<"WALK_IN" | "PRE_ORDER">("WALK_IN");
  const [pickupDate, setPickupDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [cart, setCart] = useState<CartLine[]>([]);
  const [promoCode, setPromoCode] = useState("");
  const [activePromos, setActivePromos] = useState<PromotionRecord[]>([]);
  const [taxProfile, setTaxProfile] = useState<TenantTaxProfile>({
    tax_enabled: false,
    tax_rate_pct: "0",
    service_charge_pct: "0",
  });
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
    setHydrated(true);
  }, [hydrate]);

  const loadData = useCallback(async () => {
    if (!hydrated) return;
    if (!token || !tenantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const [pRes, pmRes, oRes, sRes, profRes, promoRes] = await Promise.all([
        tenantRequest<ProductRow[]>("/products?per_page=100", { method: "GET" }, auth),
        tenantRequest<PaymentMethodOption[]>("/masters/payment-methods?per_page=50", { method: "GET" }, auth),
        tenantRequest<OutletOption[]>("/outlets?per_page=50", { method: "GET" }, auth),
        listShifts(auth, { status: "OPEN" }),
        tenantRequest<TenantTaxProfile>("/tenant/profile", { method: "GET" }, auth),
        listPromotions(auth, true),
      ]);
      setProducts(pRes.data ?? []);
      setPaymentMethods(pmRes.data ?? []);
      const oList = oRes.data ?? [];
      setOutlets(oList);
      setOutletId((prev) => prev || oList[0]?.id || "");
      setActiveShift((sRes.data ?? [])[0] ?? null);
      if (profRes.data) setTaxProfile(profRes.data);
      setActivePromos(promoRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat katalog POS.");
    } finally {
      setLoading(false);
    }
  }, [hydrated, token, tenantId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "F4" && cart.length > 0 && activeShift) {
        e.preventDefault();
        setCheckoutOpen(true);
      } else if (e.key === "F8") {
        e.preventDefault();
        setOrderType((prev) => (prev === "WALK_IN" ? "PRE_ORDER" : "WALK_IN"));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cart.length, activeShift]);

  if (hydrated && (!token || !tenantId)) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi kasir belum aktif"
          description="Silakan masuk terlebih dahulu untuk memuat katalog produk, status shift, dan memproses transaksi POS."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-white"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const flatVariants = products.flatMap((p) =>
    (p.variants ?? [])
      .filter((v) => v.is_active)
      .map((v) => ({
        id: v.id,
        sku: v.sku_code,
        label: `${p.name} — ${v.name}`,
        price: Number(v.selling_price),
      })),
  );
  const filtered = flatVariants.filter(
    (v) =>
      v.label.toLowerCase().includes(search.toLowerCase()) ||
      v.sku.toLowerCase().includes(search.toLowerCase()),
  );
  const subtotalAmount = cart.reduce((acc, it) => acc + it.price * it.qty, 0);
  const totalItems = cart.reduce((acc, it) => acc + it.qty, 0);
  const matchedPromo = activePromos.find(
    (p) => p.code.toUpperCase() === promoCode.trim().toUpperCase(),
  );
  const pricing = computeOrderPreview({
    subtotal: subtotalAmount,
    discountValue: matchedPromo ? Number(matchedPromo.discount_value) : 0,
    promoType: matchedPromo ? matchedPromo.promo_type : null,
    minOrderAmount: matchedPromo ? Number(matchedPromo.min_order_amount) : 0,
    totalQty: totalItems,
    taxEnabled: taxProfile.tax_enabled,
    taxRatePct: Number(taxProfile.tax_rate_pct || 0),
    serviceChargePct: Number(taxProfile.service_charge_pct || 0),
  });
  const totalAmount = pricing.total;
  const qtyByVariant = new Map(cart.map((c) => [c.variantId, c.qty]));

  function addToCart(v: { id: string; sku: string; label: string; price: number }) {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.variantId === v.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { variantId: v.id, sku: v.sku, name: v.label, price: v.price, qty: 1, notes: "" }];
    });
  }

  async function handleCheckout(pay: {
    paymentMethodId: string;
    paymentKind: "FULL" | "DEPOSIT_DP";
    amount: string;
  }) {
    if (!token || !tenantId || !outletId || cart.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const created = await createOrder(
        auth,
        {
          outlet_id: outletId,
          cashier_shift_id: activeShift?.id,
          channel: "WEB_POS",
          order_type: orderType,
          fulfillment_type: "PICKUP",
          pickup_date: orderType === "PRE_ORDER" ? pickupDate : undefined,
          promo_code: promoCode.trim() || undefined,
          items: cart.map((c) => ({
            product_variant_id: c.variantId,
            qty: String(c.qty),
            notes: c.notes.trim() || undefined,
          })),
        },
        makeIdemKey("web-pos-ord"),
      );
      const serverPayAmount =
        pay.paymentKind === "FULL" ? created.data.total_amount : pay.amount;
      await addOrderPayment(
        auth,
        created.data.id,
        {
          payment_method_id: pay.paymentMethodId,
          payment_kind: pay.paymentKind,
          amount: serverPayAmount,
        },
        makeIdemKey("web-pos-pay"),
      );
      const detail = await getOrderDetail(auth, created.data.id);
      setReceiptOrder(detail.data);
      setCart([]);
      setPromoCode("");
      setCheckoutOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaksi gagal diproses.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Web POS Kasir</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <StatusBadge label="● DARING" tone="success" />
            {activeShift ? (
              <StatusBadge label="Shift Aktif" tone="info" />
            ) : (
              <Link
                href="/pos/shifts"
                className="rounded-full bg-[var(--warning-bg)] px-3 py-0.5 text-xs font-semibold text-[var(--warning)] transition hover:opacity-85"
              >
                Shift Belum Dibuka — Buka di Sini →
              </Link>
            )}
            <span className="text-xs text-[var(--text-muted)]">
              {flatVariants.length} SKU tersedia
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Pilih Outlet Aktif"
            value={outletId}
            onChange={(e) => setOutletId(e.target.value)}
            className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm font-medium"
          >
            {outlets.length === 0 ? <option value="">Memuat outlet...</option> : null}
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadData()}
            className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold transition hover:border-[var(--primary)]"
          >
            Muat Ulang
          </button>
        </div>
      </header>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      <div className="grid gap-5 lg:grid-cols-[1.65fr_1fr]">
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="[F2] Cari SKU atau nama produk..."
              className="min-h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-sm outline-none transition focus:border-[var(--primary)]"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="min-h-11 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold"
              >
                Reset
              </button>
            ) : null}
          </div>

          {loading ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <SkeletonBlock className="h-28 w-full rounded-2xl" />
              <SkeletonBlock className="h-28 w-full rounded-2xl" />
              <SkeletonBlock className="h-28 w-full rounded-2xl" />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title="Produk tidak ditemukan"
              description="Coba kata kunci lain atau tambahkan produk di menu Bahan & Katalog."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((v) => {
                const inCart = qtyByVariant.get(v.id) ?? 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => addToCart(v)}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                      inCart > 0
                        ? "border-[var(--primary)] bg-[var(--primary)]/5"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                          {v.sku}
                        </span>
                        {inCart > 0 ? (
                          <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold text-white">
                            {inCart}×
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">
                        {v.label}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-[var(--primary)] tabular-nums">
                        Rp {Math.round(v.price).toLocaleString("id-ID")}
                      </span>
                      <span className="rounded-lg border border-[var(--border)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] group-hover:border-[var(--primary)] group-hover:text-[var(--primary)]">
                        + Tambah
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        <PosCartPanel
          cart={cart}
          orderType={orderType}
          pickupDate={pickupDate}
          promoCode={promoCode}
          subtotalAmount={pricing.subtotal}
          discountAmount={pricing.discount}
          serviceChargeAmount={pricing.serviceCharge}
          taxAmount={pricing.tax}
          totalAmount={totalAmount}
          totalItems={totalItems}
          hasActiveShift={Boolean(activeShift)}
          onOrderTypeChange={setOrderType}
          onPickupDateChange={setPickupDate}
          onPromoCodeChange={setPromoCode}
          onUpdateQty={(idx, delta) =>
            setCart((prev) =>
              prev[idx].qty + delta <= 0
                ? prev.filter((_, i) => i !== idx)
                : prev.map((it, i) => (i === idx ? { ...it, qty: it.qty + delta } : it)),
            )
          }
          onUpdateNotes={(idx, notes) =>
            setCart((prev) => prev.map((it, i) => (i === idx ? { ...it, notes } : it)))
          }
          onClear={() => setCart([])}
          onCheckout={() => setCheckoutOpen(true)}
        />
      </div>

      {checkoutOpen ? (
        <PosPaymentSheet
          totalAmount={totalAmount}
          orderType={orderType}
          paymentMethods={paymentMethods}
          busy={busy}
          onCancel={() => setCheckoutOpen(false)}
          onConfirm={(p) => void handleCheckout(p)}
        />
      ) : null}

      {receiptOrder ? (
        <PosReceiptPreview order={receiptOrder} onClose={() => setReceiptOrder(null)} />
      ) : null}
    </div>
  );
}
