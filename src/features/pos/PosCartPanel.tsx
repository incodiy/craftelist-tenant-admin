"use client";

import { ActionButton, SurfaceCard } from "@craftelist/ui/primitives";

export interface CartLine {
  variantId: string;
  sku: string;
  name: string;
  price: number;
  qty: number;
  notes: string;
}

interface PosCartPanelProps {
  cart: CartLine[];
  orderType: "WALK_IN" | "PRE_ORDER";
  pickupDate: string;
  promoCode: string;
  subtotalAmount: number;
  discountAmount: number;
  serviceChargeAmount: number;
  taxAmount: number;
  totalAmount: number;
  totalItems: number;
  hasActiveShift: boolean;
  onOrderTypeChange: (next: "WALK_IN" | "PRE_ORDER") => void;
  onPickupDateChange: (next: string) => void;
  onPromoCodeChange: (next: string) => void;
  onUpdateQty: (idx: number, delta: number) => void;
  onUpdateNotes: (idx: number, notes: string) => void;
  onClear: () => void;
  onCheckout: () => void;
}

export function PosCartPanel({
  cart,
  orderType,
  pickupDate,
  promoCode,
  subtotalAmount,
  discountAmount,
  serviceChargeAmount,
  taxAmount,
  totalAmount,
  totalItems,
  hasActiveShift,
  onOrderTypeChange,
  onPickupDateChange,
  onPromoCodeChange,
  onUpdateQty,
  onUpdateNotes,
  onClear,
  onCheckout,
}: PosCartPanelProps) {
  return (
    <SurfaceCard className="flex flex-col justify-between gap-4 lg:sticky lg:top-6 lg:self-start">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            Keranjang {totalItems > 0 ? `(${totalItems})` : ""}
          </h2>
          {cart.length > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="text-xs font-medium text-rose-600 hover:underline"
            >
              Kosongkan
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-elevated)] p-1">
          <button
            type="button"
            onClick={() => onOrderTypeChange("WALK_IN")}
            className={`min-h-9 rounded-lg text-xs font-semibold transition ${
              orderType === "WALK_IN"
                ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                : "text-[var(--text-muted)]"
            }`}
          >
            Walk-In
          </button>
          <button
            type="button"
            onClick={() => onOrderTypeChange("PRE_ORDER")}
            className={`min-h-9 rounded-lg text-xs font-semibold transition ${
              orderType === "PRE_ORDER"
                ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                : "text-[var(--text-muted)]"
            }`}
          >
            Pre-Order (F8)
          </button>
        </div>

        {orderType === "PRE_ORDER" ? (
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Tanggal Pengambilan PO
            </label>
            <input
              type="date"
              value={pickupDate}
              onChange={(e) => onPickupDateChange(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm"
            />
          </div>
        ) : null}

        {cart.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] py-8 text-center">
            <p className="text-sm font-medium text-[var(--text-muted)]">Keranjang masih kosong</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Klik kartu produk di kiri untuk menambah pesanan.
            </p>
          </div>
        ) : (
          <div className="max-h-[45vh] space-y-2 overflow-y-auto pr-1">
            {cart.map((c, idx) => (
              <div
                key={c.variantId}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2 font-semibold">
                  <span className="line-clamp-1">{c.name}</span>
                  <span className="shrink-0 font-mono tabular-nums">
                    Rp {Math.round(c.price * c.qty).toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(idx, -1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-mono font-semibold tabular-nums">
                    {c.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(idx, 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                  >
                    +
                  </button>
                  <input
                    type="text"
                    placeholder="Catatan..."
                    value={c.notes}
                    onChange={(e) => onUpdateNotes(idx, e.target.value)}
                    className="ml-1 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
                  />
                </div>
              </div>
            ))}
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
            value={promoCode}
            onChange={(e) => onPromoCodeChange(e.target.value.toUpperCase())}
            className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 font-mono text-xs uppercase"
          />
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-[var(--text-muted)]">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">Rp {Math.round(subtotalAmount).toLocaleString("id-ID")}</span>
          </div>
          {discountAmount > 0 ? (
            <div className="flex justify-between text-emerald-700">
              <span>Diskon Promo</span>
              <span className="font-mono tabular-nums">-Rp {Math.round(discountAmount).toLocaleString("id-ID")}</span>
            </div>
          ) : null}
          {serviceChargeAmount > 0 ? (
            <div className="flex justify-between text-[var(--text-muted)]">
              <span>Service Charge</span>
              <span className="font-mono tabular-nums">Rp {Math.round(serviceChargeAmount).toLocaleString("id-ID")}</span>
            </div>
          ) : null}
          {taxAmount > 0 ? (
            <div className="flex justify-between text-[var(--text-muted)]">
              <span>Pajak (PB1/PPN)</span>
              <span className="font-mono tabular-nums">Rp {Math.round(taxAmount).toLocaleString("id-ID")}</span>
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-[var(--text-muted)]">Total Tagihan</span>
          <span className="font-mono text-xl font-bold text-[var(--text)] tabular-nums">
            Rp {Math.round(totalAmount).toLocaleString("id-ID")}
          </span>
        </div>
        <ActionButton
          type="button"
          disabled={cart.length === 0 || !hasActiveShift}
          onClick={onCheckout}
          className="min-h-11 w-full"
        >
          {hasActiveShift ? "[F4] Bayar Sekarang" : "Buka Shift Dulu untuk Bayar"}
        </ActionButton>
      </div>
    </SurfaceCard>
  );
}
