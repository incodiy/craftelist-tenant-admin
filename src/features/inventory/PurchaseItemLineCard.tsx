"use client";

import { CraftSelect, Trash2 } from "@craftelist/ui/primitives";
import type { MasterRefItem } from "@/lib/f3-api";

export interface DraftPurchaseLine {
  key: string;
  inventory_item_id: string;
  storage_location_id: string;
  lot_code: string;
  qty_purchased: string;
  qty_base_received: string;
  pack_price: string;
  actual_total_cost: string;
  expiry_date: string;
  update_reference_cost: boolean;
}

interface PurchaseItemLineCardProps {
  line: DraftPurchaseLine;
  index: number;
  today: string;
  canRemove: boolean;
  items: ReadonlyArray<{ id: string; sku_code: string; name: string }>;
  locations: ReadonlyArray<MasterRefItem>;
  onChange: (patch: Partial<DraftPurchaseLine>) => void;
  onRemove: () => void;
}

export function PurchaseItemLineCard({
  line,
  index,
  today,
  canRemove,
  items,
  locations,
  onChange,
  onRemove,
}: PurchaseItemLineCardProps) {
  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
          Baris Item #{index + 1}
        </span>
        {canRemove ? (
          <button
            type="button"
            aria-label={`Hapus baris ${index + 1}`}
            onClick={onRemove}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <CraftSelect
          id={`${line.key}-item`}
          label="Bahan / Kemasan"
          value={line.inventory_item_id}
          onChange={(v) => onChange({ inventory_item_id: v })}
          placeholder="Pilih item..."
          options={items.map((i) => ({ value: i.id, label: `${i.sku_code} — ${i.name}` }))}
        />
        <CraftSelect
          id={`${line.key}-loc`}
          label="Lokasi Simpan"
          value={line.storage_location_id}
          onChange={(v) => onChange({ storage_location_id: v })}
          placeholder="Pilih lokasi simpan..."
          options={locations.map((loc) => ({ value: loc.id, label: loc.name }))}
        />
        <div className="space-y-1.5">
          <label htmlFor={`${line.key}-lot`} className="block text-xs font-semibold text-[var(--text)]">
            Kode Lot Unik
          </label>
          <input
            id={`${line.key}-lot`}
            value={line.lot_code}
            onChange={(e) => onChange({ lot_code: e.target.value })}
            placeholder="Mis. LOT-20261226-BHN01"
            required
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${line.key}-exp`} className="block text-xs font-semibold text-[var(--text)]">
            Tanggal Kedaluwarsa (opsional)
          </label>
          <input
            id={`${line.key}-exp`}
            type="date"
            min={today}
            value={line.expiry_date}
            onChange={(e) => onChange({ expiry_date: e.target.value })}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${line.key}-qbuy`} className="block text-xs font-semibold text-[var(--text)]">
            Qty Kemasan Dibeli
          </label>
          <input
            id={`${line.key}-qbuy`}
            type="number"
            min="0.0001"
            step="0.0001"
            value={line.qty_purchased}
            onChange={(e) => onChange({ qty_purchased: e.target.value })}
            required
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${line.key}-qbase`} className="block text-xs font-semibold text-[var(--text)]">
            Qty Diterima (Unit Dasar)
          </label>
          <input
            id={`${line.key}-qbase`}
            type="number"
            min="0.0001"
            step="0.0001"
            value={line.qty_base_received}
            onChange={(e) => onChange({ qty_base_received: e.target.value })}
            required
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${line.key}-pack`} className="block text-xs font-semibold text-[var(--text)]">
            Harga per Kemasan (Rp)
          </label>
          <input
            id={`${line.key}-pack`}
            type="number"
            min="0"
            step="0.0001"
            value={line.pack_price}
            onChange={(e) => onChange({ pack_price: e.target.value })}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${line.key}-total`} className="block text-xs font-semibold text-[var(--text)]">
            Total Biaya Aktual (Rp)
          </label>
          <input
            id={`${line.key}-total`}
            type="number"
            min="0"
            step="0.0001"
            value={line.actual_total_cost}
            onChange={(e) => onChange({ actual_total_cost: e.target.value })}
            required
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
          />
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
        <input
          type="checkbox"
          checked={line.update_reference_cost}
          onChange={(e) => onChange({ update_reference_cost: e.target.checked })}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        Perbarui biaya acuan HPP bahan berdasarkan harga lot ini
      </label>
    </div>
  );
}
