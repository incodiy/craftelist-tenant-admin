"use client";

import {
  ActionButton,
  AlertTriangle,
  DetailDrawer,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { ORDER_TYPE_LABELS, type CartConflictItem } from "./pos-utils";

const REASON_BADGE: Record<
  CartConflictItem["reason"],
  { label: string; tone: "danger" | "warning" | "info" }
> = {
  INCOMPATIBLE_MODE: { label: "Beda Mode", tone: "warning" },
  OUT_OF_STOCK: { label: "Stok Habis", tone: "danger" },
  INSUFFICIENT_STOCK: { label: "Stok Kurang", tone: "warning" },
  INACTIVE: { label: "Nonaktif", tone: "danger" },
  PRICE_CHANGED: { label: "Harga Berubah", tone: "info" },
};

interface PosCartConflictModalProps {
  open: boolean;
  title?: string;
  targetOrderType: "WALK_IN" | "PRE_ORDER";
  conflicts: CartConflictItem[];
  onAutoAdjust: () => void;
  onHoldAndClear?: () => void;
  onCancel: () => void;
}

export function PosCartConflictModal({
  open,
  title,
  targetOrderType,
  conflicts,
  onAutoAdjust,
  onHoldAndClear,
  onCancel,
}: PosCartConflictModalProps) {
  const modeLabel = ORDER_TYPE_LABELS[targetOrderType] ?? targetOrderType;
  return (
    <DetailDrawer
      open={open}
      onClose={onCancel}
      variant="modal"
      maxWidthClass="max-w-lg"
      title={title ?? `Penyesuaian Keranjang ke ${modeLabel}`}
      subtitle="Beberapa item di keranjang tidak memenuhi syarat pada mode/stok terbaru."
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)] p-3 text-xs text-[var(--warning-fg)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Pilih <strong>Sesuaikan Otomatis</strong> untuk menghapus item tidak kompatibel/habis,
            memotong qty ke sisa stok, dan menyegarkan harga terbaru.
          </p>
        </div>

        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {conflicts.map((c) => {
            const meta = REASON_BADGE[c.reason];
            return (
              <div
                key={`${c.lineKey}-${c.reason}`}
                className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--text)]">{c.name}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">{c.sku}</div>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">{c.message}</p>
                </div>
                <StatusBadge label={meta.label} tone={meta.tone} />
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-3">
          <ActionButton type="button" variant="secondary" onClick={onCancel}>
            Batal
          </ActionButton>
          {onHoldAndClear ? (
            <ActionButton type="button" variant="secondary" onClick={onHoldAndClear}>
              Parkir &amp; Mulai Kosong
            </ActionButton>
          ) : null}
          <ActionButton type="button" onClick={onAutoAdjust}>
            Sesuaikan Otomatis &amp; Lanjutkan
          </ActionButton>
        </div>
      </div>
    </DetailDrawer>
  );
}
