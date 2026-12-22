"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActionButton,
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
import { useTenantContextStore } from "@/stores/tenant-context";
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

interface CartLine {
  variantId: string;
  sku: string;
  name: string;
  price: number;
  qty: number;
  notes: string;
}

export function PosTerminal() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const searchRef = useRef<HTMLInputElement>(null);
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
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token || !tenantId) return;
    setLoading(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const [pRes, pmRes, oRes, sRes] = await Promise.all([
        tenantRequest<ProductRow[]>("/products", { method: "GET" }, auth),
        tenantRequest<PaymentMethodOption[]>("/masters/payment-methods", { method: "GET" }, auth),
        tenantRequest<OutletOption[]>("/outlets", { method: "GET" }, auth),
        listShifts(auth, { status: "OPEN" }),
      ]);
      setProducts(pRes.data ?? []);
      setPaymentMethods(pmRes.data ?? []);
      const oList = oRes.data ?? [];
      setOutlets(oList);
      if (!outletId && oList.length > 0) setOutletId(oList[0].id);
      setActiveShift((sRes.data ?? [])[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat katalog POS.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, outletId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Selective keyboard shortcuts (F2 search, F4 checkout, F8 toggle PO)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "F4" && cart.length > 0) {
        e.preventDefault();
        setCheckoutOpen(true);
      } else if (e.key === "F8") {
        e.preventDefault();
        setOrderType((prev) => (prev === "WALK_IN" ? "PRE_ORDER" : "WALK_IN"));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cart.length]);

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
  const totalAmount = cart.reduce((acc, it) => acc + it.price * it.qty, 0);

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
          items: cart.map((c) => ({
            product_variant_id: c.variantId,
            qty: String(c.qty),
            notes: c.notes.trim() || undefined,
          })),
        },
        makeIdemKey("web-pos-ord"),
      );
      await addOrderPayment(
        auth,
        created.data.id,
        {
          payment_method_id: pay.paymentMethodId,
          payment_kind: pay.paymentKind,
          amount: pay.amount,
        },
        makeIdemKey("web-pos-pay"),
      );
      const detail = await getOrderDetail(auth, created.data.id);
      setReceiptOrder(detail.data);
      setCart([]);
      setCheckoutOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaksi gagal diproses.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label="● DARING" tone="success" />
          {activeShift ? (
            <StatusBadge label="Shift OPEN" tone="info" />
          ) : (
            <Link
              href="/pos/shifts"
              className="rounded-full bg-[var(--warning-bg)] px-3 py-1 text-xs font-semibold text-[var(--warning)]"
            >
              Shift Belum Dibuka — Buka di Sini →
            </Link>
          )}
        </div>
        <select
          value={outletId}
          onChange={(e) => setOutletId(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
        >
          {outlets.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </header>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <SurfaceCard className="space-y-3">
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="[F2] Cari SKU atau nama produk..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm"
          />
          {loading ? (
            <SkeletonBlock className="h-48 w-full" />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="Produk tidak ditemukan"
              description="Coba kata kunci lain atau tambahkan produk di menu Bahan & Katalog."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => addToCart(v)}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-left transition hover:border-[var(--primary)]"
                >
                  <div className="font-mono text-[11px] text-[var(--text-muted)]">{v.sku}</div>
                  <div className="mt-1 line-clamp-2 text-sm font-semibold">{v.label}</div>
                  <div className="mt-2 font-mono text-sm font-bold text-[var(--primary)] tabular-nums">
                    Rp {Math.round(v.price).toLocaleString("id-ID")}
                  </div>
                </button>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Keranjang ({orderType})</h2>
              <ActionButton
                type="button"
                onClick={() => setOrderType((p) => (p === "WALK_IN" ? "PRE_ORDER" : "WALK_IN"))}
                className="text-xs"
              >
                [F8] {orderType === "WALK_IN" ? "Ganti PO" : "Walk-In"}
              </ActionButton>
            </div>
            {orderType === "PRE_ORDER" ? (
              <input
                type="date"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
              />
            ) : null}
            {cart.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Tap kartu produk untuk menambahkan ke keranjang.
              </p>
            ) : (
              <div className="space-y-2">
                {cart.map((c, idx) => (
                  <div
                    key={c.variantId}
                    className="rounded-xl border border-[var(--border)] p-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="truncate">{c.name}</span>
                      <span className="font-mono tabular-nums">
                        Rp {Math.round(c.price * c.qty).toLocaleString("id-ID")}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            c.qty <= 1
                              ? prev.filter((_, i) => i !== idx)
                              : prev.map((it, i) => (i === idx ? { ...it, qty: it.qty - 1 } : it)),
                          )
                        }
                        className="rounded border border-[var(--border)] px-2 py-0.5"
                      >
                        -
                      </button>
                      <span className="font-mono tabular-nums">{c.qty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, qty: it.qty + 1 } : it)),
                          )
                        }
                        className="rounded border border-[var(--border)] px-2 py-0.5"
                      >
                        +
                      </button>
                      <input
                        type="text"
                        placeholder="Catatan..."
                        value={c.notes}
                        onChange={(e) =>
                          setCart((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, notes: e.target.value } : it)),
                          )
                        }
                        className="flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between text-sm font-bold">
              <span>Total</span>
              <span className="font-mono text-lg tabular-nums">
                Rp {Math.round(totalAmount).toLocaleString("id-ID")}
              </span>
            </div>
            <ActionButton
              type="button"
              disabled={cart.length === 0 || !activeShift}
              onClick={() => setCheckoutOpen(true)}
              className="w-full"
            >
              [F4] Bayar Sekarang
            </ActionButton>
          </div>
        </SurfaceCard>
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
