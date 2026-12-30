"use client";

import { useState } from "react";
import {
  ActionButton,
  AlertTriangle,
  ConfirmDialog,
  DetailDrawer,
  InfoTooltip,
  ItemThumbnail,
  Pause,
  Play,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { PromotionRecord } from "@/lib/f6b-api";
import type {
  PosCourierOption,
  PosCustomerOption,
  PosDeliveryZoneOption,
} from "@/lib/pos-api";
import { PosCustomerPicker } from "./PosCustomerPicker";
import { PosOrderOptionsPanel } from "./PosOrderOptionsPanel";
import {
  computeLineUnitScaled,
  formatScaledRupiah,
  validatePromoForCart,
  type HeldCart,
  type PosCartLine,
  type PosPricingResult,
} from "./pos-utils";

interface PosCartPanelProps {
  auth: TenantAuthOptions | null;
  cart: PosCartLine[];
  orderType: "WALK_IN" | "PRE_ORDER";
  fulfillmentType: "PICKUP" | "DELIVERY";
  pickupDate: string;
  productionStartDate: string;
  servingTime: string;
  minDateIso?: string;
  poLeadHint: { maxLeadHours: number; maxPrepMinutes: number };
  promoCode: string;
  activePromos: PromotionRecord[];
  promoStatus: { valid: boolean; reason: string | null };
  todayIso: string;
  deliveryZones: PosDeliveryZoneOption[];
  deliveryZoneId: string;
  couriers: PosCourierOption[];
  courierId: string;
  driverName: string;
  driverPhone: string;
  trackingRef: string;
  deliveryAddress: string;
  originLat?: number;
  originLng?: number;
  poQuotaInfo: { remaining: number; limit: number } | null;
  selectedCustomer: PosCustomerOption | null;
  pricing: PosPricingResult;
  totalItems: number;
  totalQuotaWeight: number;
  hasActiveShift: boolean;
  outletIsOpen: boolean;
  isOnline: boolean;
  heldCarts: HeldCart[];
  pendingOrderNo: string | null;
  onOrderTypeChange: (next: "WALK_IN" | "PRE_ORDER") => void;
  onFulfillmentChange: (next: "PICKUP" | "DELIVERY") => void;
  onPickupDateChange: (next: string) => void;
  onProductionStartDateChange: (next: string) => void;
  onServingTimeChange: (next: string) => void;
  onDeliveryZoneChange: (id: string) => void;
  onCourierChange: (id: string) => void;
  onDriverNameChange: (val: string) => void;
  onDriverPhoneChange: (val: string) => void;
  onTrackingRefChange: (val: string) => void;
  onDeliveryAddressChange: (val: string) => void;
  onCustomerChange: (c: PosCustomerOption | null) => void;
  onPromoCodeChange: (next: string) => void;
  onUpdateQty: (idx: number, delta: number) => void;
  onUpdateNotes: (idx: number, notes: string) => void;
  onHoldCart: () => void;
  onRecallCart: (id: string) => void;
  onDeleteHeldCart: (id: string) => void;
  onClear: () => void;
  onCheckout: () => void;
}

export function PosCartPanel(props: PosCartPanelProps) {
  const {
    auth, cart, orderType, fulfillmentType, pickupDate, productionStartDate, promoCode,
    activePromos, promoStatus, todayIso, deliveryZoneId, courierId, poQuotaInfo, pricing,
    totalItems, totalQuotaWeight, hasActiveShift, outletIsOpen, isOnline, heldCarts,
    pendingOrderNo, selectedCustomer,
  } = props;
  const [heldOpen, setHeldOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const outletBlocksWalkIn = orderType === "WALK_IN" && !outletIsOpen;
  const poQuotaExceeded =
    orderType === "PRE_ORDER" && poQuotaInfo !== null && totalQuotaWeight > poQuotaInfo.remaining;
  const scheduleInvalid =
    orderType === "PRE_ORDER" &&
    Boolean(productionStartDate && pickupDate && productionStartDate > pickupDate);
  const deliveryMissing = fulfillmentType === "DELIVERY" && !deliveryZoneId && !courierId;
  const canSubmit =
    isOnline &&
    (Boolean(pendingOrderNo) ||
      (cart.length > 0 &&
        hasActiveShift &&
        !outletBlocksWalkIn &&
        !poQuotaExceeded &&
        !scheduleInvalid &&
        !deliveryMissing));

  return (
    <SurfaceCard className="flex flex-col justify-between gap-4 lg:sticky lg:top-6 lg:self-start">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text)]">
            Keranjang {totalItems > 0 ? `(${totalItems})` : ""}
          </h2>
          <div className="flex items-center gap-1.5">
            {heldCarts.length > 0 ? (
              <button
                type="button"
                onClick={() => setHeldOpen(true)}
                className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--primary)]"
              >
                <Play className="h-3 w-3" /> Parkir ({heldCarts.length})
              </button>
            ) : null}
            {cart.length > 0 && !pendingOrderNo ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={props.onHoldCart}
                  className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-[11px] font-semibold text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
                >
                  <Pause className="h-3 w-3" /> Parkir
                </button>
                <InfoTooltip
                  title="Pintasan Parkir Keranjang"
                  content="Tekan F9 untuk memarkir keranjang aktif sementara dan melayani antrian berikutnya."
                />
              </div>
            ) : null}
            {cart.length > 0 && !pendingOrderNo ? (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="text-[11px] font-semibold text-[var(--danger-fg)] hover:underline"
              >
                Kosongkan
              </button>
            ) : null}
          </div>
        </div>

        <PosCustomerPicker
          auth={auth}
          value={selectedCustomer}
          disabled={Boolean(pendingOrderNo)}
          onChange={props.onCustomerChange}
        />

        {pendingOrderNo ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)] p-2.5 text-xs text-[var(--warning-fg)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Pesanan #{pendingOrderNo} sudah tersimpan.</strong> Ulangi pembayaran tanpa membuat pesanan ganda.
            </div>
          </div>
        ) : null}

        {outletBlocksWalkIn ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-2.5 text-xs text-[var(--danger-fg)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>Outlet sedang <strong>Tutup</strong>. Beralih ke <strong>Pre-Order</strong> untuk tanggal mendatang.</div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-elevated)] p-1">
          <button
            type="button"
            disabled={Boolean(pendingOrderNo)}
            onClick={() => props.onOrderTypeChange("WALK_IN")}
            className={`min-h-9 rounded-lg text-xs font-semibold transition ${
              orderType === "WALK_IN"
                ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                : "text-[var(--text-muted)]"
            }`}
          >
            Walk-In
          </button>
          <div className="flex items-center gap-1 pr-1">
            <button
              type="button"
              disabled={Boolean(pendingOrderNo)}
              onClick={() => props.onOrderTypeChange("PRE_ORDER")}
              className={`min-h-9 flex-1 rounded-lg text-xs font-semibold transition ${
                orderType === "PRE_ORDER"
                  ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              Pre-Order
            </button>
            <InfoTooltip
              title="Pintasan Mode Pre-Order"
              content="Tekan F8 untuk berpindah cepat antara mode Walk-In dan Pre-Order. Item yang tidak kompatibel akan ditinjau otomatis."
            />
          </div>
        </div>

        <PosOrderOptionsPanel
          orderType={props.orderType}
          fulfillmentType={props.fulfillmentType}
          pickupDate={props.pickupDate}
          productionStartDate={props.productionStartDate}
          servingTime={props.servingTime}
          minDateIso={props.minDateIso}
          poLeadHint={props.poLeadHint}
          scheduleInvalid={scheduleInvalid}
          poQuotaExceeded={poQuotaExceeded}
          poQuotaInfo={props.poQuotaInfo}
          deliveryZones={props.deliveryZones}
          deliveryZoneId={props.deliveryZoneId}
          couriers={props.couriers}
          courierId={props.courierId}
          driverName={props.driverName}
          driverPhone={props.driverPhone}
          trackingRef={props.trackingRef}
          deliveryAddress={props.deliveryAddress}
          originLat={props.originLat}
          originLng={props.originLng}
          pendingOrderLocked={Boolean(pendingOrderNo)}
          onFulfillmentChange={props.onFulfillmentChange}
          onPickupDateChange={props.onPickupDateChange}
          onProductionStartDateChange={props.onProductionStartDateChange}
          onServingTimeChange={props.onServingTimeChange}
          onDeliveryZoneChange={props.onDeliveryZoneChange}
          onCourierChange={props.onCourierChange}
          onDriverNameChange={props.onDriverNameChange}
          onDriverPhoneChange={props.onDriverPhoneChange}
          onTrackingRefChange={props.onTrackingRefChange}
          onDeliveryAddressChange={props.onDeliveryAddressChange}
        />

        {cart.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] py-8 text-center">
            <p className="text-sm font-medium text-[var(--text-muted)]">Keranjang masih kosong</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Klik kartu produk di kiri atau scan barcode.</p>
          </div>
        ) : (
          <div className="max-h-[34vh] space-y-2 overflow-y-auto pr-1">
            {cart.map((c, idx) => {
              const lineTotal = computeLineUnitScaled(c) * BigInt(c.qty);
              return (
                <div
                  key={c.lineKey}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2 font-semibold">
                    <div className="flex min-w-0 items-start gap-2">
                      <ItemThumbnail src={c.imageUrl} alt={c.name} size="sm" itemType="FINISHED_GOOD" />
                      <div className="min-w-0">
                        <div className="line-clamp-1 text-[var(--text)]">{c.name}</div>
                        {c.modifiers.length > 0 ? (
                          <div className="mt-0.5 text-[10px] font-normal text-[var(--text-muted)]">
                            {c.modifiers.map((m) => `+ ${m.name}`).join(", ")}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[var(--text)] tabular-nums">
                      {formatScaledRupiah(lineTotal)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={Boolean(pendingOrderNo)}
                      onClick={() => props.onUpdateQty(idx, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                    >
                      {c.qty === 1 ? <Trash2 className="h-3.5 w-3.5 text-[var(--danger-fg)]" /> : "-"}
                    </button>
                    <span className="w-6 text-center font-mono font-semibold tabular-nums">{c.qty}</span>
                    <button
                      type="button"
                      disabled={Boolean(pendingOrderNo)}
                      onClick={() => props.onUpdateQty(idx, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                    >
                      +
                    </button>
                    <input
                      type="text"
                      placeholder="Catatan..."
                      disabled={Boolean(pendingOrderNo)}
                      value={c.notes}
                      onChange={(e) => props.onUpdateNotes(idx, e.target.value)}
                      className="ml-1 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-[var(--border)] pt-3">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-[var(--text-muted)]">
            Kode Promo / Voucher (opsional)
          </label>
          <input
            type="text"
            placeholder="Mis. HEMAT10"
            disabled={Boolean(pendingOrderNo)}
            value={promoCode}
            onChange={(e) => props.onPromoCodeChange(e.target.value.toUpperCase())}
            className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 font-mono text-xs uppercase"
          />
          {activePromos.length > 0 && !pendingOrderNo ? (
            <div className="flex flex-wrap gap-1">
              {activePromos.slice(0, 6).map((p) => {
                const check = validatePromoForCart(p, p.code, pricing.subtotal, todayIso, totalItems);
                const selected = promoCode.trim().toUpperCase() === p.code.toUpperCase();
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={check.reason ?? `Terapkan promo ${p.code}`}
                    onClick={() => props.onPromoCodeChange(selected ? "" : p.code.toUpperCase())}
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                      selected
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                        : check.valid
                          ? "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)] hover:border-[var(--primary)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    {p.code}
                    {p.promo_type === "BUNDLE" ? " · ≥2 item" : ""}
                  </button>
                );
              })}
            </div>
          ) : null}
          {promoCode.trim() ? (
            <p className={`text-[11px] ${promoStatus.valid ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>
              {promoStatus.valid ? "Kode promo aktif dan diterapkan." : promoStatus.reason}
            </p>
          ) : null}
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-[var(--text-muted)]">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatScaledRupiah(pricing.subtotal)}</span>
          </div>
          {pricing.discount > BigInt(0) ? (
            <div className="flex justify-between text-[var(--success-fg)]">
              <span>Diskon Promo</span>
              <span className="font-mono tabular-nums">-{formatScaledRupiah(pricing.discount)}</span>
            </div>
          ) : null}
          {pricing.deliveryFee > BigInt(0) ? (
            <div className="flex justify-between text-[var(--text-muted)]">
              <span>Ongkos Kirim</span>
              <span className="font-mono tabular-nums">{formatScaledRupiah(pricing.deliveryFee)}</span>
            </div>
          ) : null}
          {pricing.serviceCharge > BigInt(0) ? (
            <div className="flex justify-between text-[var(--text-muted)]">
              <span>Service Charge</span>
              <span className="font-mono tabular-nums">{formatScaledRupiah(pricing.serviceCharge)}</span>
            </div>
          ) : null}
          {pricing.tax > BigInt(0) ? (
            <div className="flex justify-between text-[var(--text-muted)]">
              <span>Pajak (PB1/PPN)</span>
              <span className="font-mono tabular-nums">{formatScaledRupiah(pricing.tax)}</span>
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-[var(--text-muted)]">Total Tagihan</span>
          <span className="font-mono text-xl font-bold text-[var(--text)] tabular-nums">
            {formatScaledRupiah(pricing.total)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ActionButton
            type="button"
            disabled={!canSubmit}
            onClick={props.onCheckout}
            className="min-h-11 flex-1"
          >
            {!isOnline
              ? "Luring — Transaksi Dijeda"
              : pendingOrderNo
                ? `Ulangi Pembayaran #${pendingOrderNo}`
                : !hasActiveShift
                  ? "Buka Shift Dulu untuk Bayar"
                  : outletBlocksWalkIn
                    ? "Outlet Sedang Tutup"
                    : poQuotaExceeded
                      ? "Kuota PO Tidak Mencukupi"
                      : scheduleInvalid
                        ? "Perbaiki Jadwal PO"
                        : deliveryMissing
                          ? "Pilih Zona / Kurir"
                          : "Bayar Sekarang"}
          </ActionButton>
          <InfoTooltip
            title="Pintasan Bayar Sekarang"
            content="Tekan F4 untuk langsung membuka dialog pembayaran saat seluruh validasi keranjang terpenuhi."
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Kosongkan Keranjang?"
        description={`Semua ${totalItems} item di keranjang aktif akan dihapus. Gunakan tombol Parkir jika ingin menyimpannya sementara.`}
        confirmLabel="Ya, Kosongkan"
        cancelLabel="Batal"
        danger
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          props.onClear();
        }}
      />

      <DetailDrawer
        open={heldOpen}
        onClose={() => setHeldOpen(false)}
        variant="modal"
        maxWidthClass="max-w-lg"
        title="Keranjang Tersimpan (Parkir)"
        subtitle="Pilih pesanan yang diparkir untuk dilanjutkan; harga & stok akan dicek ulang ke server."
      >
        <div className="space-y-2">
          {heldCarts.map((hc) => (
            <div
              key={hc.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs"
            >
              <div className="min-w-0">
                <div className="font-bold text-[var(--text)]">{hc.label}</div>
                <div className="mt-0.5 text-[var(--text-muted)]">
                  {hc.lines.reduce((a, l) => a + l.qty, 0)} item · {hc.orderType === "PRE_ORDER" ? `PO ${hc.pickupDate}` : "Walk-In"} · {new Date(hc.savedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <ActionButton
                  type="button"
                  className="min-h-8 px-3 text-xs"
                  onClick={() => {
                    props.onRecallCart(hc.id);
                    setHeldOpen(false);
                  }}
                >
                  Lanjutkan
                </ActionButton>
                <button
                  type="button"
                  aria-label="Hapus keranjang tersimpan"
                  onClick={() => props.onDeleteHeldCart(hc.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </DetailDrawer>
    </SurfaceCard>
  );
}
