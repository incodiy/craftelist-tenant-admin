"use client";

import Link from "next/link";
import {
  ActionButton,
  ContextualGuideBanner,
  formatIdr,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { ProductionRecipeContextDto } from "@/lib/f4-production-api";
import type { SubDraft } from "./ProductionBatchOptionalSections";
import { computeBomRequiredQty, formatCleanQty, isValidPositiveDecimal } from "./production-utils";

export function ProductionBatchSidebar({
  isEdit,
  context,
  multiplier,
  expectedYieldPreview,
  linkedCount,
  subRows,
  canViewCosts,
  formError,
  saving,
}: {
  isEdit: boolean;
  context: ProductionRecipeContextDto | null;
  multiplier: string;
  expectedYieldPreview: number | null;
  linkedCount: number;
  subRows: SubDraft[];
  canViewCosts: boolean;
  formError: string | null;
  saving: boolean;
}) {
  const validMult = isValidPositiveDecimal(multiplier);
  const bomLines = (context && validMult ? context.ingredients : []).map((ing) => {
    const qty = computeBomRequiredQty(ing.qty_per_base_recipe, ing.scales_with_yield, multiplier);
    const subMatch = subRows.find(
      (s) => s.replacement_item_id && (s.group_or_sku === ing.sku_code || ing.group_codes.includes(s.group_or_sku)),
    );
    const replCand = subMatch
      ? ing.substitution_candidates.find((c) => c.item_id === subMatch.replacement_item_id)
      : null;
    const avail = replCand ? Number(replCand.available_qty) : Number(ing.available_qty);
    const unitCost = replCand?.reference_unit_cost ?? ing.reference_unit_cost;
    const lineEstCost = unitCost ? qty * Number(unitCost) : null;
    return {
      key: `${ing.inventory_item_id}-${ing.sku_code}`,
      name: replCand ? `${replCand.item_name} (Sub)` : subMatch?.replacement_label ?? ing.item_name,
      unit: replCand?.unit_code ?? ing.unit_code,
      qty,
      avail,
      sufficient: avail >= qty,
      lineEstCost,
    };
  }).filter((b) => b.qty > 0);

  const shortCnt = bomLines.filter((b) => !b.sufficient).length;
  const estTotal = canViewCosts
    ? bomLines.reduce((acc, b) => acc + (b.lineEstCost ?? 0), 0)
    : null;

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Batch</h2>
          <StatusBadge label="Terjadwal" tone="neutral" dot />
        </div>

        <div className="space-y-2 border-y border-[var(--border)] py-3 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-muted)]">Resep</span>
            <span className="truncate font-semibold text-[var(--text)]">{context?.recipe_name ?? "—"}</span>
          </div>
          {context?.source_warehouse_name ? (
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-muted)]">Gudang Sumber</span>
              <span className="truncate font-medium text-[var(--text)]">{context.source_warehouse_name}</span>
            </div>
          ) : null}
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-muted)]">Multiplier</span>
            <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
              {validMult ? `${formatCleanQty(multiplier, 4)}×` : "—"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-muted)]">Estimasi Hasil</span>
            <span className="font-mono text-sm font-bold tabular-nums text-[var(--primary)]">
              {expectedYieldPreview !== null
                ? `${formatCleanQty(expectedYieldPreview, 2)} ${context?.output_unit_code ?? ""}`
                : "—"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-muted)]">Est. Biaya Bahan</span>
            <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
              {canViewCosts && estTotal !== null ? formatIdr(String(Math.round(estTotal))) : "Terkunci (RBAC)"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-muted)]">PO Tertaut</span>
            <span className="font-mono font-semibold tabular-nums text-[var(--text)]">{linkedCount} item</span>
          </div>
        </div>

        {bomLines.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                Kebutuhan Bahan Real ({bomLines.length})
              </p>
              <StatusBadge
                label={shortCnt > 0 ? `${shortCnt} Kurang` : "Semua Cukup"}
                tone={shortCnt > 0 ? "danger" : "success"}
                dot
              />
            </div>
            <div className="max-h-60 space-y-1 overflow-y-auto pr-1 text-[11px]">
              {bomLines.map((b) => (
                <div
                  key={b.key}
                  className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 ${
                    b.sufficient ? "bg-[var(--surface-elevated)]/60" : "border border-[var(--danger)]/35 bg-[var(--danger-bg)]/35"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--text)]">{b.name}</p>
                    <p className={`text-[10px] font-mono ${b.sufficient ? "text-[var(--text-muted)]" : "text-[var(--danger-fg)]"}`}>
                      Stok {formatCleanQty(b.avail, 2)} {b.unit}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--text)]">
                    {formatCleanQty(b.qty, 2)} {b.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {formError ? (
          <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
            {formError}
          </div>
        ) : null}

        <div className="flex flex-col gap-2 pt-1">
          <ActionButton type="submit" variant="primary" loading={saving} className="min-h-10 w-full">
            {isEdit ? "Simpan Perubahan Batch" : "Jadwalkan Batch Produksi"}
          </ActionButton>
          <Link
            href="/production?tab=batches"
            className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
          >
            Batal
          </Link>
        </div>
      </SurfaceCard>

      <ContextualGuideBanner
        storageKey="production-create"
        title="Alur Batch Produksi"
        summary="Skala multiplier otomatis mengikuti resep standar (mis. BCG-REG 4× = 5 box). Perhitungan preview identik 100% dengan pemotongan FEFO server."
        compact
        defaultOpen={!context}
      />
    </div>
  );
}
