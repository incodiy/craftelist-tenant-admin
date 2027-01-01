"use client";

import { useState } from "react";
import {
  ActionButton,
  Plus,
  Search,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { InventoryItemDto, MasterRefItem } from "@/lib/inventory-items-api";
import { formatUnitCostRp } from "@/lib/number-format";

export interface ProductCreateIngredientRow {
  clientKey: string;
  inventory_item_id: string;
  qty_per_base_recipe: string;
  scales_with_yield: boolean;
  is_packaging: boolean;
}

export function makeCreateIngredientRow(): ProductCreateIngredientRow {
  const key =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `ing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    clientKey: key,
    inventory_item_id: "",
    qty_per_base_recipe: "100",
    scales_with_yield: true,
    is_packaging: false,
  };
}

interface ProductCreateRecipeSectionProps {
  auth: TenantAuthOptions;
  categories: MasterRefItem[];
  itemMap: Map<string, InventoryItemDto>;
  recName: string;
  multiplier: string;
  yieldQty: string;
  bakeLossPct: string;
  lines: ProductCreateIngredientRow[];
  canViewCosts: boolean;
  disabled?: boolean;
  onChangeRecName: (v: string) => void;
  onChangeMultiplier: (v: string) => void;
  onChangeYieldQty: (v: string) => void;
  onChangeBakeLossPct: (v: string) => void;
  onRegisterItem: (item: InventoryItemDto) => void;
  onChangeLines: (next: ProductCreateIngredientRow[]) => void;
}

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

export function ProductCreateRecipeSection({
  auth,
  categories,
  itemMap,
  recName,
  multiplier,
  yieldQty,
  bakeLossPct,
  lines,
  canViewCosts,
  disabled = false,
  onChangeRecName,
  onChangeMultiplier,
  onChangeYieldQty,
  onChangeBakeLossPct,
  onRegisterItem,
  onChangeLines,
}: ProductCreateRecipeSectionProps) {
  const [pickerLineKey, setPickerLineKey] = useState<string | null>(null);

  const disabledIds = new Set(
    lines
      .filter((l) => l.clientKey !== pickerLineKey && l.inventory_item_id)
      .map((l) => l.inventory_item_id),
  );

  const updateRow = (key: string, patch: Partial<ProductCreateIngredientRow>) => {
    onChangeLines(lines.map((r) => (r.clientKey === key ? { ...r, ...patch } : r)));
  };

  const handleAddLine = () => {
    const newRow = makeCreateIngredientRow();
    // Prepend newest row at top so user doesn't have to scroll down.
    onChangeLines([newRow, ...lines]);
    setPickerLineKey(newRow.clientKey);
  };

  return (
    <SurfaceCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">3. Komponen Resep Awal</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Pilih bahan lewat tabel pencarian server — cepat walau katalog berisi ribuan SKU.
          </p>
        </div>
        {!disabled ? (
          <ActionButton
            type="button"
            variant="secondary"
            onClick={handleAddLine}
            className="min-h-9 gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Baris Bahan
          </ActionButton>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <label className="space-y-1 text-xs font-semibold sm:col-span-2">
          <span>Nama Resep</span>
          <input
            value={recName}
            onChange={(e) => onChangeRecName(e.target.value)}
            placeholder="Mis. Resep Utama"
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal"
          />
        </label>
        <label className="space-y-1 text-xs font-semibold">
          <span>Skala Batch (x)</span>
          <FormattedNumberInput value={multiplier} onValueChange={onChangeMultiplier} className={NUM_INPUT} />
        </label>
        <label className="space-y-1 text-xs font-semibold">
          <span>Hasil / Yield</span>
          <FormattedNumberInput value={yieldQty} onValueChange={onChangeYieldQty} className={NUM_INPUT} />
        </label>
        <label className="space-y-1 text-xs font-semibold sm:col-span-2">
          <span>Susut Panggang (%)</span>
          <FormattedNumberInput value={bakeLossPct} onValueChange={onChangeBakeLossPct} placeholder="0 - 99" className={NUM_INPUT} />
        </label>
      </div>

      {lines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
          Belum ada bahan dipilih. Klik <strong>+ Tambah Baris Bahan</strong> untuk menambahkan.
        </div>
      ) : (
        <div className="space-y-2">
          {lines.map((row) => {
            const item = row.inventory_item_id ? itemMap.get(row.inventory_item_id) : undefined;
            const unit = item?.base_unit_code ?? "unit";
            const unitCost =
              canViewCosts && item?.cost_visible && item.reference_unit_cost !== null
                ? Number(item.reference_unit_cost)
                : null;
            const estSubtotal =
              unitCost !== null && row.qty_per_base_recipe.trim()
                ? unitCost * Number(row.qty_per_base_recipe) * (row.scales_with_yield ? Number(multiplier || "1") : 1)
                : null;

            return (
              <div
                key={row.clientKey}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-2.5"
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setPickerLineKey(row.clientKey)}
                  className="flex min-h-10 min-w-52 flex-1 items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-left text-xs hover:border-[var(--primary)]"
                >
                  <span className="truncate font-semibold text-[var(--text)]">
                    {item ? `${item.sku_code} — ${item.name}` : "Pilih bahan / kemasan / sub-resep..."}
                  </span>
                  <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                </button>
                <div className="relative w-28">
                  <FormattedNumberInput
                    value={row.qty_per_base_recipe}
                    onValueChange={(v) => updateRow(row.clientKey, { qty_per_base_recipe: v })}
                    placeholder="Qty"
                    required
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-11 pl-2.5 font-mono text-xs tabular-nums"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 font-mono text-[10px] text-[var(--text-muted)]">
                    {unit}
                  </span>
                </div>
                <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={row.is_packaging}
                    onChange={(e) => updateRow(row.clientKey, { is_packaging: e.target.checked })}
                    className="accent-[var(--primary)]"
                  />
                  Kemasan
                </label>
                <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={row.scales_with_yield}
                    onChange={(e) => updateRow(row.clientKey, { scales_with_yield: e.target.checked })}
                    className="accent-[var(--primary)]"
                  />
                  Ikut Skala
                </label>
                {item ? (
                  <StatusBadge
                    label={
                      canViewCosts
                        ? estSubtotal !== null && Number.isFinite(estSubtotal)
                          ? formatUnitCostRp(estSubtotal)
                          : "Sub-Resep"
                        : "Terkunci"
                    }
                    tone="neutral"
                  />
                ) : null}
                {lines.length > 1 && !disabled ? (
                  <button
                    type="button"
                    onClick={() => onChangeLines(lines.filter((r) => r.clientKey !== row.clientKey))}
                    title="Hapus baris bahan"
                    aria-label="Hapus baris bahan"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <InventoryItemPickerModal
        open={Boolean(pickerLineKey)}
        auth={auth}
        categories={categories}
        disabledIds={disabledIds}
        onClose={() => setPickerLineKey(null)}
        onSelect={(picked) => {
          onRegisterItem(picked);
          if (pickerLineKey) {
            updateRow(pickerLineKey, {
              inventory_item_id: picked.id,
              is_packaging: picked.item_type === "PACKAGING",
              scales_with_yield: picked.item_type !== "PACKAGING",
            });
          }
          setPickerLineKey(null);
        }}
      />
    </SurfaceCard>
  );
}
