"use client";

import {
  CraftDateInput,
  CraftSelect,
  CraftTimeInput,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { PosCourierOption, PosDeliveryZoneOption } from "@/lib/pos-api";
import { DeliveryAddressPicker } from "./DeliveryAddressPicker";
import { COURIER_KIND_LABELS, formatDecimalRupiah } from "./pos-utils";

interface PosOrderOptionsPanelProps {
  orderType: "WALK_IN" | "PRE_ORDER";
  fulfillmentType: "PICKUP" | "DELIVERY";
  pickupDate: string;
  productionStartDate: string;
  servingTime: string;
  poLeadHint: { maxLeadHours: number; maxPrepMinutes: number };
  scheduleInvalid: boolean;
  poQuotaExceeded: boolean;
  poQuotaInfo: { remaining: number; limit: number } | null;
  minDateIso?: string;
  deliveryZones: PosDeliveryZoneOption[];
  deliveryZoneId: string;
  couriers: PosCourierOption[];
  courierId: string;
  driverName: string;
  driverPhone: string;
  trackingRef: string;
  deliveryAddress: string;
  pendingOrderLocked: boolean;
  originLat?: number;
  originLng?: number;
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
}

export function PosOrderOptionsPanel(p: PosOrderOptionsPanelProps) {
  return (
    <div className="space-y-2.5">
      {p.orderType === "PRE_ORDER" ? (
        <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">
                Start Produksi (opsional)
              </label>
              <CraftDateInput
                ariaLabel="Start Date Pengerjaan PO"
                value={p.productionStartDate}
                allowClear
                onChange={p.onProductionStartDateChange}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">
                Tanggal Saji / Ambil *
              </label>
              <CraftDateInput
                ariaLabel="Tanggal Saji Pre-Order"
                value={p.pickupDate}
                min={p.minDateIso}
                allowClear={false}
                onChange={p.onPickupDateChange}
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Jam Target Saji
            </label>
            <div className="w-36 shrink-0">
              <CraftTimeInput
                ariaLabel="Jam Target Saji Pre-Order"
                size="sm"
                allowClear={false}
                placeholder="Pilih jam saji"
                disabled={p.pendingOrderLocked}
                value={p.servingTime}
                onChange={p.onServingTimeChange}
              />
            </div>
          </div>
          {p.poLeadHint.maxLeadHours > 0 || p.poLeadHint.maxPrepMinutes > 0 ? (
            <p className="text-[10px] text-[var(--text-muted)]">
              Estimasi dari produk/resep: lead time maks{" "}
              <strong className="font-mono text-[var(--text)]">
                {p.poLeadHint.maxLeadHours} jam
              </strong>{" "}
              · durasi batch{" "}
              <strong className="font-mono text-[var(--text)]">
                {p.poLeadHint.maxPrepMinutes} mnt
              </strong>
              .
            </p>
          ) : null}
          {p.scheduleInvalid ? (
            <p className="text-[11px] font-semibold text-[var(--danger-fg)]">
              Tanggal mulai produksi tidak boleh melewati tanggal saji.
            </p>
          ) : null}
          {p.poQuotaInfo ? (
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[var(--text-muted)]">Sisa Kuota PO Harian</span>
              <StatusBadge
                label={`${p.poQuotaInfo.remaining} / ${p.poQuotaInfo.limit} slot`}
                tone={
                  p.poQuotaExceeded
                    ? "danger"
                    : p.poQuotaInfo.remaining <= 5
                      ? "warning"
                      : "success"
                }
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
            disabled={p.pendingOrderLocked}
            onClick={() => p.onFulfillmentChange(f)}
            className={`min-h-8 rounded-lg text-[11px] font-semibold transition ${
              p.fulfillmentType === f
                ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                : "text-[var(--text-muted)]"
            }`}
          >
            {f === "PICKUP" ? "Ambil di Toko" : "Kirim / Kurir"}
          </button>
        ))}
      </div>

      {p.fulfillmentType === "DELIVERY" ? (
        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
          <CraftSelect
            id="pos-delivery-zone"
            label="Zona Pengiriman"
            value={p.deliveryZoneId}
            onChange={p.onDeliveryZoneChange}
            placeholder="Pilih zona (opsional bila pilih kurir)..."
            options={[
              { value: "", label: "Tanpa zona (pakai tarif kurir)" },
              ...p.deliveryZones
                .filter((z) => z.is_active)
                .map((z) => ({
                  value: z.id,
                  label: `${z.name} (${formatDecimalRupiah(z.flat_fee)})`,
                })),
            ]}
          />
          <CraftSelect
            id="pos-courier-select"
            label="Kurir / Layanan Antar"
            value={p.courierId}
            onChange={p.onCourierChange}
            placeholder="Pilih kurir terdaftar..."
            options={[
              { value: "", label: "Belum ditetapkan" },
              ...p.couriers
                .filter((c) => c.is_active)
                .map((c) => ({
                  value: c.id,
                  label: `${c.name} · ${COURIER_KIND_LABELS[c.courier_kind] ?? c.courier_kind} (${formatDecimalRupiah(c.default_fee)}, ±${c.estimated_minutes}m)`,
                })),
            ]}
          />
          <DeliveryAddressPicker
            value={p.deliveryAddress}
            onChange={p.onDeliveryAddressChange}
            originLat={p.originLat}
            originLng={p.originLng}
            disabled={p.pendingOrderLocked}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={p.driverName}
              onChange={(e) => p.onDriverNameChange(e.target.value)}
              placeholder="Nama driver (opsional)"
              className="min-h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px]"
            />
            <input
              type="text"
              value={p.driverPhone}
              onChange={(e) => p.onDriverPhoneChange(e.target.value)}
              placeholder="No. HP driver (opsional)"
              className="min-h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-[11px]"
            />
          </div>
          <input
            type="text"
            value={p.trackingRef}
            onChange={(e) => p.onTrackingRefChange(e.target.value)}
            placeholder="No. resi / kode booking instan (opsional)"
            className="min-h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-[11px]"
          />
        </div>
      ) : null}
    </div>
  );
}
