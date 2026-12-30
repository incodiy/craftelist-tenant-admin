"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ClipboardCheck,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ExternalLink,
  FeedbackBanner,
  HelpCircle,
  Maximize2,
  Minimize2,
  Monitor,
  StatusBadge,
  Tv,
} from "@craftelist/ui/primitives";
import { CraftSelect } from "@craftelist/ui/primitives";
import { PosCartConflictModal } from "./PosCartConflictModal";
import { PosCartPanel } from "./PosCartPanel";
import { PosCatalogGrid } from "./PosCatalogGrid";
import { PosModifierModal } from "./PosModifierModal";
import { PosPaymentSheet } from "./PosPaymentSheet";
import { PosProductDetailModal } from "./PosProductDetailModal";
import { PosQuickOrdersDrawer } from "./PosQuickOrdersDrawer";
import { PosReceiptPreview } from "./PosReceiptPreview";
import { PosShortcutsModal } from "./PosShortcutsModal";
import { openPosExternalView, saveQueueUrl } from "./pos-utils";
import { usePosSession } from "./usePosSession";

export function PosTerminal() {
  const s = usePosSession();
  const searchRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef(s);
  stateRef.current = s;
  const [isFullscreen, setIsFullscreen] = useState(false);

  // P1-3: Stable keyboard shortcut listener sharing unified `canCheckout` guard with Checkout button.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const cur = stateRef.current;
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
        return;
      }
      if (e.key === "F1" || (!inInput && e.key === "?")) {
        e.preventDefault();
        cur.setShortcutsOpen((prev) => !prev);
        return;
      }
      if (inInput) return;
      if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "F4" && cur.canCheckout) {
        e.preventDefault();
        cur.setCheckoutOpen(true);
      } else if (e.key === "F8" && !cur.pendingOrder) {
        e.preventDefault();
        cur.requestOrderTypeChange(cur.orderType === "WALK_IN" ? "PRE_ORDER" : "WALK_IN");
      } else if (e.key === "F9" && cur.cart.length > 0 && !cur.pendingOrder) {
        e.preventDefault();
        cur.handleHoldCart();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  function openExternalDisplay(path: string, windowName: string) {
    if (!openPosExternalView(path, windowName, s.displayOpenMode)) {
      s.setFeedback({
        kind: "error",
        text: "Popup diblokir oleh browser. Izinkan popup untuk situs ini atau ubah mode ke Tab Baru.",
      });
    }
  }

  const queueUrl = s.tenantProfile.slug
    ? `/pos/queue?slug=${encodeURIComponent(s.tenantProfile.slug)}${s.outletId ? `&outlet_id=${encodeURIComponent(s.outletId)}` : ""}`
    : "/pos/queue";

  useEffect(() => {
    if (s.tenantProfile.slug) saveQueueUrl(queueUrl);
  }, [s.tenantProfile.slug, queueUrl]);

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

  const originLat = s.activeOutlet?.latitude ? Number(s.activeOutlet.latitude) : undefined;
  const originLng = s.activeOutlet?.longitude ? Number(s.activeOutlet.longitude) : undefined;

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-5 space-y-4"
          : "space-y-4"
      }
    >
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">Web POS Kasir</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <StatusBadge
              label={s.isOnline ? "● DARING" : "● LURING — Transaksi dijeda"}
              tone={s.isOnline ? "success" : "danger"}
            />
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
            onClick={() => s.setQuickOrdersOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20"
          >
            <ClipboardCheck className="h-3.5 w-3.5" /> Order Aktif
          </button>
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
          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? "Keluar layar penuh (Esc)" : "Mode fokus layar penuh"}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isFullscreen ? "Keluar" : "Layar Penuh"}
          </button>
          <CraftSelect
            id="pos-outlet-select"
            value={s.outletId}
            onChange={s.requestOutletChange}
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
              void s.loadOutletRefs();
            }}
            className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold hover:border-[var(--primary)]"
          >
            Muat Ulang
          </button>
        </div>
      </header>

      {s.loadError ? <ErrorState message={s.loadError} onRetry={() => void s.loadMetadata()} /> : null}
      {s.refError ? <ErrorState message={s.refError} onRetry={() => void s.loadOutletRefs()} /> : null}
      <FeedbackBanner feedback={s.feedback} onDismiss={() => s.setFeedback(null)} />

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
          outletId={s.outletId}
          userRole={s.userRole}
          isSuperadmin={s.isSuperadmin}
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
          auth={s.auth}
          cart={s.cart}
          orderType={s.orderType}
          fulfillmentType={s.fulfillmentType}
          pickupDate={s.pickupDate}
          productionStartDate={s.productionStartDate}
          servingTime={s.servingTime}
          minDateIso={s.todayIso}
          poLeadHint={s.poLeadHint}
          promoCode={s.promoCode}
          activePromos={s.activePromos}
          promoStatus={s.promoCheck}
          todayIso={s.todayIso}
          deliveryZones={s.deliveryZones}
          deliveryZoneId={s.deliveryZoneId}
          couriers={s.couriers}
          courierId={s.courierId}
          driverName={s.driverName}
          driverPhone={s.driverPhone}
          trackingRef={s.trackingRef}
          deliveryAddress={s.deliveryAddress}
          originLat={Number.isFinite(originLat) ? originLat : undefined}
          originLng={Number.isFinite(originLng) ? originLng : undefined}
          poQuotaInfo={s.poQuotaInfo}
          selectedCustomer={s.selectedCustomer}
          pricing={s.pricing}
          totalItems={s.totalItems}
          totalQuotaWeight={s.totalQuotaWeight}
          hasActiveShift={Boolean(s.activeShift)}
          outletIsOpen={s.activeOutlet?.is_open ?? true}
          isOnline={s.isOnline}
          heldCarts={s.heldCarts}
          pendingOrderNo={s.pendingOrder?.order.order_no ?? null}
          onOrderTypeChange={s.requestOrderTypeChange}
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
          onCustomerChange={s.setSelectedCustomer}
          onPromoCodeChange={s.setPromoCode}
          onUpdateQty={s.updateCartQty}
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

      <ConfirmDialog
        open={Boolean(s.pendingOutletSwitchId)}
        title="Pindah Outlet Kasir?"
        description="Keranjang atau pesanan menunggu pembayaran milik outlet saat ini tidak dapat dicampur dengan outlet lain. Lanjutkan pindah outlet dan kosongkan keranjang?"
        confirmLabel="Ya, Kosongkan & Pindah"
        cancelLabel="Tetap di Outlet Ini"
        danger
        onCancel={() => s.setPendingOutletSwitchId(null)}
        onConfirm={() => {
          if (s.pendingOutletSwitchId) s.applyOutletSwitch(s.pendingOutletSwitchId, true);
        }}
      />

      <PosCartConflictModal
        open={Boolean(s.conflictState)}
        title={s.conflictState?.title}
        targetOrderType={s.conflictState?.targetOrderType ?? s.orderType}
        conflicts={s.conflictState?.conflicts ?? []}
        onAutoAdjust={s.confirmAutoAdjust}
        onHoldAndClear={s.conflictState?.recallHeldEntry ? undefined : s.confirmHoldAndClear}
        onCancel={() => s.setConflictState(null)}
      />

      <PosQuickOrdersDrawer
        open={s.quickOrdersOpen}
        auth={s.auth}
        outletId={s.outletId}
        timezone={s.tenantTz}
        onClose={() => s.setQuickOrdersOpen(false)}
        onReprintReceipt={(ord) => {
          s.setQuickOrdersOpen(false);
          s.setReceiptOrder(ord);
        }}
        onFeedback={s.setFeedback}
      />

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
          timezone={s.tenantTz}
          paymentMethodName={s.lastPaymentMethodName}
          onClose={() => s.setReceiptOrder(null)}
        />
      ) : null}
    </div>
  );
}
