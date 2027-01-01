"use client";

import { useMemo, useState } from "react";
import {
  ActionButton,
  CraftSelect,
  InfoTooltip,
  MoneyText,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { InventoryItemDto, MasterRefItem } from "@/lib/f3-api";
import type { SubstitutionGroupDto } from "@/lib/product-studio-api";
import {
  estimateIngredientLineCost,
  isZeroDecimalString,
  RECIPE_ING_TYPE_OPTIONS,
  type RecipeIngredientRowState,
} from "./recipe-utils";

interface RecipeIngredientsSectionProps {
  auth: TenantAuthOptions;
  categories: MasterRefItem[];
  substitutionGroups: SubstitutionGroupDto[];
  outputItemId: string;
  isSubRecipeOutput: boolean;
  multiplier: string;
  canViewCosts: boolean;
  rows: RecipeIngredientRowState[];
  onChangeRows: (next: RecipeIngredientRowState[]) => void;
}

const ROW_NUM_CLS =
  "min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums";

export function RecipeIngredientsSection({
  auth,
  categories,
  substitutionGroups,
  outputItemId,
  isSubRecipeOutput,
  multiplier,
  canViewCosts,
  rows,
  onChangeRows,
}: RecipeIngredientsSectionProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const disabledIds = useMemo(() => {
    const s = new Set<string>();
    if (outputItemId) s.add(outputItemId);
    for (const r of rows) {
      if (r.inventory_item_id) s.add(r.inventory_item_id);
    }
    return s;
  }, [outputItemId, rows]);

  const sgOptions = useMemo(
    () => [
      { value: "", label: "Tanpa grup substitusi" },
      ...substitutionGroups.map((g) => ({
        value: g.id,
        label: g.name,
      })),
    ],
    [substitutionGroups],
  );

  const typeOptions = useMemo(
    () =>
      isSubRecipeOutput
        ? RECIPE_ING_TYPE_OPTIONS.filter((o) => o.value !== "SUB_RECIPE")
        : RECIPE_ING_TYPE_OPTIONS,
    [isSubRecipeOutput],
  );

  const handleSelectItem = (item: InventoryItemDto) => {
    if (isSubRecipeOutput && item.item_type === "SUB_RECIPE") return;
    const isPkg = item.item_type === "PACKAGING";
    const nextRow: RecipeIngredientRowState = {
      clientKey: `${item.id}-${Date.now()}`,
      inventory_item_id: item.id,
      sku_code: item.sku_code,
      item_name: item.name,
      item_type: item.item_type,
      unit_code: item.base_unit_code ?? "unit",
      reference_unit_cost: item.reference_unit_cost,
      cost_visible: item.cost_visible,
      qty_per_base_recipe: isPkg ? "1" : "100",
      scales_with_yield: !isPkg,
      is_packaging: isPkg,
      substitution_group: null,
      substitution_group_id: item.substitution_group_id ?? null,
    };
    // Prepend newest row at top so users do not need to scroll down
    onChangeRows([nextRow, ...rows]);
  };

  const updateRow = (key: string, patch: Partial<RecipeIngredientRowState>) => {
    onChangeRows(rows.map((r) => (r.clientKey === key ? { ...r, ...patch } : r)));
  };

  const removeRow = (key: string) => {
    onChangeRows(rows.filter((r) => r.clientKey !== key));
  };

  return (
    <SurfaceCard className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-bold text-[var(--text)]">
              3. Komposisi Bahan, Kemasan &amp; Sub-Resep
            </h2>
            <InfoTooltip
              content="Bahan baru ditambahkan di posisi paling atas. Gunakan 'Kemasan' untuk memisahkan subtotal kotak/stiker dari bahan adonan, dan 'Ikut Skala' untuk mengalikan takaran dengan Skala Resep (x)."
            />
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {rows.length} komponen dipilih · Pemilihan memakai modal paginasi server agar ringan hingga ribuan SKU.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSubRecipeOutput ? (
            <StatusBadge label="Maks. 1 level sub-resep" tone="warning" dot />
          ) : null}
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => setPickerOpen(true)}
            className="min-h-9 px-3 text-xs"
          >
            + Tambah Bahan
          </ActionButton>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
          Belum ada bahan di resep ini. Klik <strong>+ Tambah Bahan</strong> untuk memilih dari katalog server.
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => {
            const qtyZero = isZeroDecimalString(row.qty_per_base_recipe);
            const costZero =
              canViewCosts &&
              row.cost_visible &&
              row.item_type !== "SUB_RECIPE" &&
              isZeroDecimalString(row.reference_unit_cost);
            const lineCost = estimateIngredientLineCost(
              row.qty_per_base_recipe,
              multiplier,
              row.scales_with_yield,
              row.reference_unit_cost,
            );

            return (
              <div
                key={row.clientKey}
                className={`space-y-2.5 rounded-xl border p-3 ${
                  qtyZero || costZero
                    ? "border-[var(--warning)]/45 bg-[var(--warning-bg)]/15"
                    : "border-[var(--border)] bg-[var(--surface-elevated)]/30"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[var(--primary)]">
                        {row.sku_code}
                      </span>
                      <span className="text-xs font-bold text-[var(--text)]">{row.item_name}</span>
                      {row.item_type === "SUB_RECIPE" ? (
                        <StatusBadge label="Sub-Resep" tone="warning" dot />
                      ) : row.item_type === "PACKAGING" ? (
                        <StatusBadge label="Kemasan" tone="neutral" />
                      ) : null}
                      {qtyZero ? (
                        <StatusBadge label="Takaran 0 (opsional)" tone="warning" />
                      ) : null}
                      {costZero ? (
                        <StatusBadge label="Harga patokan Rp 0" tone="warning" />
                      ) : null}
                    </div>
                    {canViewCosts && row.cost_visible ? (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {row.item_type === "SUB_RECIPE"
                          ? "Biaya otomatis dihitung dari resep aktif sub-resep di server."
                          : `Patokan Rp ${row.reference_unit_cost ?? "0"}/${row.unit_code} · Est. baris `}
                        {row.item_type !== "SUB_RECIPE" ? (
                          <MoneyText value={lineCost} className="font-semibold text-[var(--text)]" />
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRow(row.clientKey)}
                    aria-label={`Hapus ${row.item_name}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-[150px_minmax(0,1fr)_auto_auto] sm:items-end">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text-muted)]">
                      Takaran ({row.unit_code})
                    </label>
                    <div className="relative">
                      <FormattedNumberInput
                        value={row.qty_per_base_recipe}
                        allowDecimal
                        onValueChange={(raw) => updateRow(row.clientKey, { qty_per_base_recipe: raw })}
                        placeholder="0"
                        className={`${ROW_NUM_CLS} pr-10`}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-[10px] text-[var(--text-muted)]">
                        {row.unit_code}
                      </span>
                    </div>
                  </div>

                  <CraftSelect
                    label="Grup Substitusi"
                    value={row.substitution_group_id ?? ""}
                    onChange={(v) =>
                      updateRow(row.clientKey, {
                        substitution_group_id: v || null,
                        substitution_group: null,
                      })
                    }
                    placeholder="Tanpa grup substitusi"
                    options={sgOptions}
                  />

                  <label className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={Boolean(row.is_packaging)}
                      onChange={(e) => updateRow(row.clientKey, { is_packaging: e.target.checked })}
                      className="accent-[var(--primary)]"
                    />
                    <span>Kemasan</span>
                    <InfoTooltip content="Masuk ke subtotal Kemasan pada HPP (tidak otomatis mengubah flag Ikut Skala)." />
                  </label>

                  <label className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={Boolean(row.scales_with_yield)}
                      onChange={(e) => updateRow(row.clientKey, { scales_with_yield: e.target.checked })}
                      className="accent-[var(--primary)]"
                    />
                    <span>Ikut Skala</span>
                    <InfoTooltip content="Jika dicentang, takaran dikalikan Skala Resep (x). Matikan untuk box/stiker yang dihitung per batch jadi." />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <InventoryItemPickerModal
        open={pickerOpen}
        auth={auth}
        categories={categories}
        disabledIds={disabledIds}
        excludeType="FINISHED_GOOD"
        typeFilterOptions={typeOptions}
        title={
          isSubRecipeOutput
            ? "Pilih Bahan Baku atau Kemasan (Sub-Resep maks. 1 level)"
            : "Pilih Bahan, Kemasan, atau Sub-Resep"
        }
        onClose={() => setPickerOpen(false)}
        onSelect={handleSelectItem}
      />
    </SurfaceCard>
  );
}
