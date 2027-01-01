"use client";

import {
  CraftSelect,
  InfoTooltip,
  Search,
  StatusBadge,
  Trash2,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { BasicRefItem } from "@/lib/f6a-api";
import {
  compareDecimalStringsSafe,
  computeOpnameLineVariance,
  formatCleanNumber,
  formatQty,
} from "./inventory-labels";

export interface DraftOpnameLine {
  key: string;
  inventory_lot_id: string;
  lot_code: string;
  item_name: string;
  base_unit_code: string;
  system_qty: string;
  counted_qty: string;
  waste_reason_id: string;
}

export { computeOpnameLineVariance as getOpnameLineVariance };

interface OpnameLineCardProps {
  line: DraftOpnameLine;
  index: number;
  canRemove: boolean;
  isDuplicate: boolean;
  wasteReasons: BasicRefItem[];
  onOpenPicker: () => void;
  onChange: (patch: Partial<DraftOpnameLine>) => void;
  onRemove: () => void;
}

export function OpnameLineCard({
  line,
  index,
  canRemove,
  isDuplicate,
  wasteReasons,
  onOpenPicker,
  onChange,
  onRemove,
}: OpnameLineCardProps) {
  const v = computeOpnameLineVariance(line);
  const vCmp = v !== null ? compareDecimalStringsSafe(v, "0") : null;
  const needsReason = vCmp !== null && vCmp < 0;

  return (
    <div
      className={`space-y-3 rounded-xl border p-4 ${
        isDuplicate
          ? "border-[var(--danger)] bg-[var(--danger-bg)]/20"
          : "border-[var(--border)] bg-[var(--surface-elevated)]/40"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Lot #{index + 1}
          </span>
          {v !== null && vCmp !== null ? (
            <StatusBadge
              label={
                vCmp === 0
                  ? "Sesuai"
                  : vCmp < 0
                    ? `Susut ${formatCleanNumber(v)} ${line.base_unit_code}`
                    : `Lebih +${formatCleanNumber(v)} ${line.base_unit_code}`
              }
              tone={vCmp === 0 ? "success" : vCmp < 0 ? "danger" : "info"}
            />
          ) : null}
          {isDuplicate ? <StatusBadge label="Lot Duplikat" tone="danger" /> : null}
        </div>
        {canRemove ? (
          <button
            type="button"
            aria-label={`Hapus baris ${index + 1}`}
            onClick={onRemove}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor={`${line.key}-lot-btn`} className="block text-xs font-semibold text-[var(--text)]">
              Lot Persediaan
            </label>
            <InfoTooltip
              title="Picker Lot Terpaginasi"
              content="Hanya menampilkan lot dari gudang yang dipilih dengan pencarian server-side."
            />
          </div>
          <button
            id={`${line.key}-lot-btn`}
            type="button"
            onClick={onOpenPicker}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-left transition hover:border-[var(--primary)]/60"
          >
            {line.inventory_lot_id ? (
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xs font-bold text-[var(--primary)]">{line.lot_code}</p>
                <p className="truncate text-[10px] text-[var(--text-muted)]">
                  {line.item_name} · Sistem {formatQty(line.system_qty, line.base_unit_code)}
                </p>
              </div>
            ) : (
              <span className="text-xs text-[var(--text-muted)]">Pilih lot gudang...</span>
            )}
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${line.key}-qty`} className="block text-xs font-semibold text-[var(--text)]">
            Kuantitas Fisik {line.base_unit_code ? `(${line.base_unit_code})` : ""}
          </label>
          <FormattedNumberInput
            id={`${line.key}-qty`}
            value={line.counted_qty}
            onValueChange={(val) => onChange({ counted_qty: val })}
            allowDecimal
            required
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
          />
        </div>

        <CraftSelect
          id={`${line.key}-reason`}
          label={needsReason ? "Alasan Waste (Wajib)" : "Alasan Waste (opsional)"}
          value={line.waste_reason_id}
          onChange={(val) => onChange({ waste_reason_id: val })}
          placeholder="Pilih alasan..."
          options={wasteReasons.map((r) => ({ value: r.id, label: r.name }))}
        />
      </div>
    </div>
  );
}
