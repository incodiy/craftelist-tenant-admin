"use client";

import { CraftSelect } from "@craftelist/ui/primitives";
import { COURIER_KIND_OPTIONS } from "./masters-config";

export function MasterCourierFields({
  form,
  outletOpts,
  inputCls,
  setField,
}: {
  form: Record<string, unknown>;
  outletOpts: Array<{ value: string; label: string }>;
  inputCls: string;
  setField: (k: string, v: unknown) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
          <span>Kode Kurir *</span>
          <input
            required
            maxLength={32}
            placeholder="KUR-INT"
            value={String(form.code ?? "")}
            onChange={(e) => setField("code", e.target.value.toUpperCase())}
            className={`${inputCls} font-mono uppercase`}
          />
        </label>
        <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
          <span>Jenis Kurir *</span>
          <CraftSelect
            value={String(form.courier_kind ?? "INTERNAL")}
            onChange={(v) => setField("courier_kind", v)}
            options={COURIER_KIND_OPTIONS}
          />
        </div>
      </div>
      <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
        <span>Nama Kurir / Layanan *</span>
        <input
          required
          maxLength={120}
          placeholder="Kurir Internal Toko / GoSend Instant"
          value={String(form.name ?? "")}
          onChange={(e) => setField("name", e.target.value)}
          className={inputCls}
        />
      </label>
      <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
        <span>Cakupan Outlet</span>
        <CraftSelect
          value={String(form.outlet_id ?? "")}
          onChange={(v) => setField("outlet_id", v)}
          options={outletOpts}
          placeholder="Semua outlet..."
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
          <span>Tarif Default (Rp)</span>
          <input
            inputMode="decimal"
            value={String(form.default_fee ?? "0")}
            onChange={(e) => setField("default_fee", e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
        </label>
        <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
          <span>Estimasi Antar (mnt)</span>
          <input
            type="number"
            min={0}
            max={10080}
            value={String(form.estimated_minutes ?? "30")}
            onChange={(e) => setField("estimated_minutes", e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
          <span>Nama PIC / Driver</span>
          <input
            maxLength={120}
            value={String(form.contact_name ?? "")}
            onChange={(e) => setField("contact_name", e.target.value)}
            className={inputCls}
          />
        </label>
        <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
          <span>No. HP / WhatsApp</span>
          <input
            maxLength={40}
            value={String(form.contact_phone ?? "")}
            onChange={(e) => setField("contact_phone", e.target.value)}
            className={`${inputCls} font-mono`}
          />
        </label>
      </div>
      <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
        <span>Info Kendaraan / Catatan</span>
        <input
          maxLength={80}
          placeholder="mis. Motor Box • D 4210 ZB"
          value={String(form.vehicle_info ?? "")}
          onChange={(e) => setField("vehicle_info", e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
        <input
          type="checkbox"
          checked={Boolean(form.is_active)}
          onChange={(e) => setField("is_active", e.target.checked)}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        <span>Aktif di POS &amp; Pesanan</span>
      </label>
    </>
  );
}
