"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  CraftSelect,
  EmptyState,
  ErrorState,
  ExternalLink,
  HelpCircle,
  Monitor,
  StatusBadge,
  Tv,
} from "@craftelist/ui/primitives";
import { PosCartPanel } from "./PosCartPanel";
import { PosCatalogGrid } from "./PosCatalogGrid";
import { PosModifierModal } from "./PosModifierModal";
import { PosPaymentSheet } from "./PosPaymentSheet";
import { PosProductDetailModal } from "./PosProductDetailModal";
import { PosReceiptPreview } from "./PosReceiptPreview";
import { PosShortcutsModal } from "./PosShortcutsModal";
import { usePosSession } from "./usePosSession";

export function PosTerminal() {
  const s = usePosSession();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "F1" || (!inInput && e.key === "?")) {
        e.preventDefault();
        s.setShortcutsOpen((prev) => !prev);
        return;
      }
      if (inInput) return;
      if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "F4" && (s.pendingOrder || (s.cart.length > 0 && s.activeShift))) {
        e.preventDefault();
        s.setCheckoutOpen(true);
      } else if (e.key === "F8" && !s.pendingOrder) {
        e.preventDefault();
        s.setOrderType((prev) => (prev === "WALK_IN" ? "PRE_ORDER" : "WALK_IN"));
        s.setPage(1);
      } else if (e.key === "F9" && s.cart.length > 0 && !s.pendingOrder) {
        e.preventDefault();
        s.handleHoldCart();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s]);

  function openExternalDisplay(path: string, windowName: string) {
    const win =
      s.displayOpenMode === "window"
        ? window.open(
            path,
            windowName,
            "popup=yes,width=1280,height=800,menubar=no,toolbar=no,location=no,status=no",
          )
        : window.open(path, "_blank", "noopener");
    if (!win) {
      s.setFeedback({
        kind: "error",
        text: "Popup diblokir oleh browser. Izinkan popup untuk situs ini atau ubah mode ke Tab Baru.",
      });
    } else if (s.displayOpenMode === "window") {
      win.focus();
    }
  }

  const queueUrl = s.tenantProfile.slug
    ? `/pos/queue?slug=${encodeURIComponent(s.tenantProfile.slug)}${s.outletId ? `&outlet_id=${encodeURIComponent(s.outletId)}` : ""}`
    : "/pos/queue";

  if (s.hydrated && !s.auth) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <EmptyState
          title="Sesi kasir belum aktif"
          description="Silakan masuk terlebih dahulu untuk memuat katalog produk, status shift, dan memproses transaksi POS."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">Web POS Kasir</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <StatusBadge label="● DARING" tone="success" />
            {s.activeOutlet ? (
              <StatusBadge
                label={s.activeOutlet.is_open ? "Outlet Buka" : "Outlet Tutup"}
                tone={s.activeOutlet.is_open ? "success" : "danger"}
              />
            ) : null}
            {s.activeShift ? (
              <StatusBadge label={`Shift Aktif · ${s.activeOutlet?.name ?? ""}`} tone="info" />
            ) : (
              <Link
                href="/pos/shifts"
                className="rounded-full bg-[var(--warning-bg)] px-3 py-0.5 text-xs font-semibold text-[var(--warning-fg)] transition hover:opacity-85"
              >
                Shift Belum Dibuka — Buka di Sini →
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openExternalDisplay("/pos/customer-display", "craftelist-customer-display")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            <Monitor className="h-3.5 w-3.5" /> Layar Pelanggan
          </button>
          <button
            type="button"
            onClick={() => openExternalDisplay(queueUrl, "craftelist-queue-tv")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            <Tv className="h-3.5 w-3.5" /> Antrian TV
          </button>
          <button
            type="button"
            onClick={s.toggleDisplayOpenMode}
            title="Klik untuk mengganti mode buka Layar Pelanggan & Antrian TV"
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {s.displayOpenMode === "window" ? "Jendela" : "Tab"}
          </button>
          <button
            type="button"
            onClick={() => s.setShortcutsOpen(true)}
            title="Daftar pintasan keyboard (F1 atau ?)"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            <HelpCircle className="h-3.5 w-3.5" /> Pintasan
          </button>
          <CraftSelect
            id="pos-outlet-select"
            value={s.outletId}
            onChange={(next) => {
              s.setOutletId(next);
              s.setPage(1);
              s.setDeliveryZoneId("");
              s.handleCourierChange("");
            }}
            placeholder="Memuat outlet..."
            className="w-52"
            options={s.outlets.map((o) => ({
              value: o.id,
              label: `${o.name} (${o.is_open ? "Buka" : "Tutup"})`,
            }))}
          />
          <button
            type="button"
            onClick={() => {
              void s.loadMetadata();
              void s.loadCatalog();
            }}
            className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold hover:border-[var(--primary)]"
          >
            Muat Ulang
          </button>
        </div>
      </header>

      {s.loadError ? <ErrorState message={s.loadError} onRetry={() => void s.loadMetadata()} /> : null}
      {s.feedback ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium ${
            s.feedback.kind === "success"
              ? "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
              : "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
          }`}
        >
          <span className="flex items-center gap-2">
            {s.feedback.kind === "error" ? <AlertTriangle className="h-4 w-4 shrink-0" /> : null}
            {s.feedback.text}
          </span>
          <button type="button" onClick={() => s.setFeedback(null)} className="text-[11px] font-bold underline">
            Tutup
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.65fr_1fr]">
        <PosCatalogGrid
          searchRef={searchRef}
          search={s.search}
          onSearchChange={s.setSearch}
          onBarcodeEnter={(code) => void s.handleBarcodeEnter(code)}
          categories={s.categories}
          categoryId={s.categoryId}
          onCategoryChange={(id) => {
            s.setCategoryId(id);
            s.setPage(1);
          }}
          orderType={s.orderType}
          inStockOnly={s.inStockOnly}
          onInStockOnlyChange={(val) => {
            s.setInStockOnly(val);
            s.setPage(1);
          }}
          products={s.products}
          qtyByVariant={s.qtyByVariant}
          page={s.page}
          totalPages={s.totalPages}
          totalCount={s.totalCount}
          loading={s.metaLoading || s.catalogLoading}
          onPageChange={s.setPage}
          onQuickAdd={(p, v) => void s.handleQuickAdd(p, v)}
          onDecrementVariant={s.handleDecrementVariant}
          onOpenDetail={s.setDetailProduct}
        />

        <PosCartPanel
          cart={s.cart}
          orderType={s.orderType}
          fulfillmentType={s.fulfillmentType}
          pickupDate={s.pickupDate}
          productionStartDate={s.productionStartDate}
          servingTime={s.servingTime}
          poLeadHint={s.poLeadHint}
          promoCode={s.promoCode}
          promoStatus={s.promoCheck}
          deliveryZones={s.deliveryZones}
          deliveryZoneId={s.deliveryZoneId}
          couriers={s.couriers}
          courierId={s.courierId}
          driverName={s.driverName}
          driverPhone={s.driverPhone}
          trackingRef={s.trackingRef}
          deliveryAddress={s.deliveryAddress}
          poQuotaInfo={s.poQuotaInfo}
          pricing={s.pricing}
          totalItems={s.totalItems}
          totalQuotaWeight={s.totalQuotaWeight}
          hasActiveShift={Boolean(s.activeShift)}
          outletIsOpen={s.activeOutlet?.is_open ?? true}
          heldCarts={s.heldCarts}
          pendingOrderNo={s.pendingOrder?.order.order_no ?? null}
          onOrderTypeChange={(m) => {
            s.setOrderType(m);
            s.setPage(1);
          }}
          onFulfillmentChange={s.setFulfillmentType}
          onPickupDateChange={s.setPickupDate}
          onProductionStartDateChange={s.setProductionStartDate}
          onServingTimeChange={s.setServingTime}
          onDeliveryZoneChange={s.setDeliveryZoneId}
          onCourierChange={s.handleCourierChange}
          onDriverNameChange={s.setDriverName}
          onDriverPhoneChange={s.setDriverPhone}
          onTrackingRefChange={s.setTrackingRef}
          onDeliveryAddressChange={s.setDeliveryAddress}
          onPromoCodeChange={s.setPromoCode}
          onUpdateQty={(idx, delta) =>
            s.setCart((prev) =>
              prev[idx].qty + delta <= 0
                ? prev.filter((_, i) => i !== idx)
                : prev.map((it, i) => (i === idx ? { ...it, qty: it.qty + delta } : it)),
            )
          }
          onUpdateNotes={(idx, notes) =>
            s.setCart((prev) => prev.map((it, i) => (i === idx ? { ...it, notes } : it)))
          }
          onHoldCart={s.handleHoldCart}
          onRecallCart={s.recallHeldCart}
          onDeleteHeldCart={s.deleteHeldCart}
          onClear={() => s.setCart([])}
          onCheckout={() => s.setCheckoutOpen(true)}
        />
      </div>

      <PosShortcutsModal open={s.shortcutsOpen} onClose={() => s.setShortcutsOpen(false)} />

      {s.auth ? (
        <PosProductDetailModal
          open={Boolean(s.detailProduct)}
          auth={s.auth}
          product={s.detailProduct}
          orderType={s.orderType}
          onClose={() => s.setDetailProduct(null)}
          onPickVariant={(prod, variant, groups) => {
            s.setDetailProduct(null);
            if (groups.length > 0) {
              s.setModPick({ product: prod, variant, groups });
            } else {
              s.appendCartLine(prod, variant, [], "");
            }
          }}
        />
      ) : null}

      <PosModifierModal
        open={Boolean(s.modPick)}
        product={s.modPick?.product ?? null}
        variant={s.modPick?.variant ?? null}
        groups={s.modPick?.groups ?? []}
        onClose={() => s.setModPick(null)}
        onConfirm={(modifiers, notes) => {
          if (s.modPick) s.appendCartLine(s.modPick.product, s.modPick.variant, modifiers, notes);
          s.setModPick(null);
        }}
      />

      <PosPaymentSheet
        key={s.pendingOrder?.order.id ?? `pay-${s.checkoutOpen}`}
        open={s.checkoutOpen}
        totalScaled={s.effectiveTotalScaled}
        orderType={s.orderType}
        pendingOrderNo={s.pendingOrder?.order.order_no ?? null}
        completedPartsCount={s.pendingOrder?.paidParts ?? 0}
        paymentMethods={s.paymentMethods}
        busy={s.busy}
        onCancel={() => {
          s.setCheckoutOpen(false);
          s.setPreviewPm(null);
        }}
        onMethodPreviewChange={s.setPreviewPm}
        onConfirm={(payments) => void s.handleCheckout(payments)}
      />

      {s.receiptOrder && s.auth ? (
        <PosReceiptPreview
          auth={s.auth}
          order={s.receiptOrder}
          tenantName={s.tenantProfile.business_name}
          outletName={s.activeOutlet?.name ?? ""}
          outletAddress={s.activeOutlet?.address}
          paymentMethodName={s.lastPaymentMethodName}
          onClose={() => s.setReceiptOrder(null)}
        />
      ) : null}
    </div>
  );
}
