"use client";

import {
  ActionButton,
  AlertTriangle,
  CraftDateInput,
  CraftSelect,
  DetailDrawer,
  ItemThumbnail,
  Pause,
  Play,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { useState } from "react";
import type { PosDeliveryZoneOption } from "@/lib/pos-api";
import {
  computeLineUnitScaled,
  formatScaledRupiah,
  type HeldCart,
  type PosCartLine,
  type PosPricingResult,
} from "./pos-utils";

interface PosCartPanelProps {
  cart: PosCartLine[];
  orderType: "WALK_IN" | "PRE_ORDER";
  fulfillmentType: "PICKUP" | "DELIVERY";
  pickupDate: string;
  promoCode: string;
  promoStatus: { valid: boolean; reason: string | null };
  deliveryZones: PosDeliveryZoneOption[];
  deliveryZoneId: string;
  deliveryAddress: string;
  poQuotaInfo: { remaining: number; limit: number } | null;
  pricing: PosPricingResult;
  totalItems: number;
  totalQuotaWeight: number;
  hasActiveShift: boolean;
  outletIsOpen: boolean;
  heldCarts: HeldCart[];
  pendingOrderNo: string | null;
  onOrderTypeChange: (next: "WALK_IN" | "PRE_ORDER") => void;
  onFulfillmentChange: (next: "PICKUP" | "DELIVERY") => void;
  onPickupDateChange: (next: string) => void;
  onDeliveryZoneChange: (id: string) => void;
  onDeliveryAddressChange: (val: string) => void;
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
    cart,
    orderType,
    fulfillmentType,
    pickupDate,
    promoCode,
    promoStatus,
    deliveryZones,
    deliveryZoneId,
    deliveryAddress,
    poQuotaInfo,
    pricing,
    totalItems,
    totalQuotaWeight,
    hasActiveShift,
    outletIsOpen,
    heldCarts,
    pendingOrderNo,
  } = props;
  const [heldOpen, setHeldOpen] = useState(false);

  const outletBlocksWalkIn = orderType === "WALK_IN" && !outletIsOpen;
  const poQuotaExceeded =
    orderType === "PRE_ORDER" && poQuotaInfo !== null && totalQuotaWeight > poQuotaInfo.remaining;
  const deliveryZoneMissing = fulfillmentType === "DELIVERY" && !deliveryZoneId;
  const canSubmit =
    Boolean(pendingOrderNo) ||
    (cart.length > 0 && hasActiveShift && !outletBlocksWalkIn && !poQuotaExceeded && !deliveryZoneMissing);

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
              <button
                type="button"
                onClick={props.onHoldCart}
                title="Parkir keranjang sementara [F9]"
                className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-[11px] font-semibold text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
              >
                <Pause className="h-3 w-3" /> Parkir
              </button>
            ) : null}
            {cart.length > 0 && !pendingOrderNo ? (
              <button
                type="button"
                onClick={props.onClear}
                className="text-[11px] font-semibold text-[var(--danger-fg)] hover:underline"
              >
                Kosongkan
              </button>
            ) : null}
          </div>
        </div>

        {pendingOrderNo ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)] p-2.5 text-xs text-[var(--warning-fg)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Pesanan #{pendingOrderNo} sudah tersimpan.</strong> Pembayaran sebelumnya belum selesai — klik tombol di bawah untuk mengulangi pembayaran tanpa membuat pesanan ganda.
            </div>
          </div>
        ) : null}

        {outletBlocksWalkIn ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-2.5 text-xs text-[var(--danger-fg)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>Outlet ini sedang <strong>Tutup</strong>. Pesanan Walk-In diblokir; beralih ke <strong>Pre-Order</strong> untuk tanggal besok atau buka kembali outlet.</div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-elevated)] p-1">
          {(["WALK_IN", "PRE_ORDER"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              disabled={Boolean(pendingOrderNo)}
              onClick={() => props.onOrderTypeChange(mode)}
              className={`min-h-9 rounded-lg text-xs font-semibold transition ${
                orderType === mode
                  ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              {mode === "WALK_IN" ? "Walk-In" : "Pre-Order (F8)"}
            </button>
          ))}
        </div>

        {orderType === "PRE_ORDER" ? (
          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">Tanggal Pengambilan PO</label>
              <CraftDateInput
                ariaLabel="Tanggal Pengambilan PO"
                value={pickupDate}
                allowClear={false}
                onChange={props.onPickupDateChange}
              />
            </div>
            {poQuotaInfo ? (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-muted)]">Sisa Kuota PO Harian</span>
                <StatusBadge
                  label={`${poQuotaInfo.remaining} / ${poQuotaInfo.limit} slot`}
                  tone={poQuotaExceeded ? "danger" : poQuotaInfo.remaining <= 5 ? "warning" : "success"}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-elevated)] p-1">
          {(["PICKUP", "DELIVERY"] as const).map((f) => (
            <button
              key={f}
              type="button"
              disabled={Boolean(pendingOrderNo)}
              onClick={() => props.onFulfillmentChange(f)}
              className={`min-h-8 rounded-lg text-[11px] font-semibold transition ${
                fulfillmentType === f
                  ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              {f === "PICKUP" ? "Ambil di Toko" : "Kirim / Kurir"}
            </button>
          ))}
        </div>

        {fulfillmentType === "DELIVERY" ? (
          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-2.5">
            <CraftSelect
              id="pos-delivery-zone"
              label="Zona Pengiriman"
              value={deliveryZoneId}
              onChange={props.onDeliveryZoneChange}
              placeholder="Pilih zona kurir..."
              options={deliveryZones
                .filter((z) => z.is_active)
                .map((z) => ({
                  value: z.id,
                  label: `${z.name} (${formatScaledRupiah(BigInt(Math.round(Number(z.flat_fee || 0))) * BigInt(10000))})`,
                }))}
            />
            <input
              type="text"
              value={deliveryAddress}
              onChange={(e) => props.onDeliveryAddressChange(e.target.value)}
              placeholder="Alamat lengkap penerima..."
              className="min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
            />
          </div>
        ) : null}

        {cart.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] py-8 text-center">
            <p className="text-sm font-medium text-[var(--text-muted)]">Keranjang masih kosong</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Klik + Tambah atau scan barcode di katalog.</p>
          </div>
        ) : (
          <div className="max-h-[38vh] space-y-2 overflow-y-auto pr-1">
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
                      -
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
        <div className="space-y-1">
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
        <ActionButton
          type="button"
          disabled={!canSubmit}
          onClick={props.onCheckout}
          className="min-h-11 w-full"
        >
          {pendingOrderNo
            ? `Ulangi Pembayaran #${pendingOrderNo}`
            : !hasActiveShift
              ? "Buka Shift Dulu untuk Bayar"
              : outletBlocksWalkIn
                ? "Outlet Sedang Tutup"
                : poQuotaExceeded
                  ? "Kuota PO Tidak Mencukupi"
                  : deliveryZoneMissing
                    ? "Pilih Zona Pengiriman"
                    : "[F4] Bayar Sekarang"}
        </ActionButton>
      </div>

      <DetailDrawer
        open={heldOpen}
        onClose={() => setHeldOpen(false)}
        variant="modal"
        maxWidthClass="max-w-lg"
        title="Keranjang Tersimpan (Parkir)"
        subtitle="Pilih pesanan yang diparkir untuk dilanjutkan kembali di layar kasir."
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
