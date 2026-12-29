"use client";

import { AlertTriangle, StatusBadge } from "@craftelist/ui/primitives";
import {
  formatCleanDecimal,
  formatUnitCostRp,
  SUBSTITUTION_TIER_META,
} from "@/lib/number-format";
import type { SubstitutionGroupDto } from "@/lib/product-studio-api";

interface SubstitutionAlternativesPreviewProps {
  activeGroup?: SubstitutionGroupDto;
  currentItemId: string;
  baseUnitCode: string;
  disableSubstitution: boolean;
  disabled?: boolean;
  onSwapItem: (newItemId: string) => void;
}

/**
 * Displays live database alternatives directly beneath the Tab 2 substitution dropdown
 * so owners immediately see competing brands & prices without opening the drawer first.
 */
export function SubstitutionAlternativesPreview({
  activeGroup,
  currentItemId,
  baseUnitCode,
  disableSubstitution,
  disabled = false,
  onSwapItem,
}: SubstitutionAlternativesPreviewProps) {
  if (disableSubstitution) {
    return (
      <p className="text-[11px] text-[var(--text-muted)]">
        Substitusi dikunci — simulasi Terbaik/Terburuk hanya membandingkan harga pemasok dari bahan ini saja.
      </p>
    );
  }
  if (!activeGroup) return null;

  const alternatives = activeGroup.members_preview.filter(
    (m) => m.inventory_item_id !== currentItemId,
  );

  if (alternatives.length === 0) {
    return (
      <div className="flex items-center gap-1.5 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning-bg)]/35 px-2.5 py-1.5 text-[11px] text-[var(--warning-fg)]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Grup <strong>{activeGroup.name}</strong> baru berisi 1 bahan — belum ada alternatif pembanding.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border)]/70 bg-[var(--surface)]/70 px-2.5 py-2 text-[11px]">
      <span className="font-semibold text-[var(--text-muted)]">
        Alternatif di {activeGroup.name}:
      </span>
      {alternatives.map((alt) => {
        const displayPrice = alt.best_quote_unit_cost ?? alt.reference_unit_cost;
        const ratio = Number(alt.substitution_ratio);
        const hasRatio = Number.isFinite(ratio) && Math.abs(ratio - 1) > 0.0001;
        const tierMeta = SUBSTITUTION_TIER_META[alt.quality_tier] ?? {
          label: alt.quality_tier,
          tone: "neutral" as const,
        };
        return (
          <button
            key={alt.inventory_item_id}
            type="button"
            disabled={disabled}
            onClick={() => onSwapItem(alt.inventory_item_id)}
            title={
              alt.compatibility_note ||
              `Klik untuk langsung mengganti baris ini dengan ${alt.name}`
            }
            className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/45 px-2 py-1 text-left text-[10.5px] transition hover:border-[var(--primary)]/50 hover:bg-[var(--primary)]/10 disabled:opacity-60"
          >
            <span className="font-bold text-[var(--text)]">{alt.name}</span>
            <StatusBadge label={tierMeta.label} tone={tierMeta.tone} />
            <span className="font-mono text-[var(--text)] tabular-nums">
              {formatUnitCostRp(displayPrice)}/{alt.base_unit_code || baseUnitCode}
            </span>
            {alt.best_supplier_name ? (
              <span className="text-[var(--text-muted)]">({alt.best_supplier_name})</span>
            ) : null}
            {hasRatio ? (
              <span className="rounded bg-[var(--primary)]/12 px-1 font-mono text-[10px] text-[var(--primary)]">
                ×{formatCleanDecimal(alt.substitution_ratio)}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
