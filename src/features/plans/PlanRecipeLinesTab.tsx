"use client";

import {
  ActionButton,
  CraftSelect,
  Plus,
  Search,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import type { InventoryItemDto } from "@/lib/f3-api";
import type {
  PlanSimulationOutputDto,
  SubstitutionGroupDto,
} from "@/lib/product-studio-api";
import {
  formatRp,
  makeEmptyLine,
  NUM_INPUT_CLS,
  type PlanFormLine,
} from "./plan-helpers";

interface PlanRecipeLinesTabProps {
  lines: PlanFormLine[];
  items: InventoryItemDto[];
  substitutionGroups: SubstitutionGroupDto[];
  simulation?: PlanSimulationOutputDto | null;
  disabled?: boolean;
  onChangeLines: (next: PlanFormLine[]) => void;
  onOpenPriceDrawer: (lineIndex: number, itemId: string) => void;
}

export function PlanRecipeLinesTab({
  lines,
  items,
  substitutionGroups,
  simulation,
  disabled = false,
  onChangeLines,
  onOpenPriceDrawer,
}: PlanRecipeLinesTabProps) {
  const usableItems = items.filter((it) => it.item_type !== "FINISHED_GOOD");
  const itemOptions = usableItems.map((it) => ({
    value: it.id,
    label: `${it.sku_code} — ${it.name}${it.item_type === "SUB_RECIPE" ? " (Sub-Resep)" : ""}`,
  }));
  const sgOptions = [
    { value: "", label: "Tanpa grup substitusi" },
    ...substitutionGroups.map((g) => ({ value: g.id, label: `${g.code} — ${g.name}` })),
  ];

  const updateLine = (idx: number, patch: Partial<PlanFormLine>) => {
    onChangeLines(lines.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const estWeightSet = new Set(simulation?.estimated_weight_items ?? []);
  const inactiveQuoteSet = new Set(simulation?.inactive_quote_items ?? []);
  const costDriverMap = new Map(
    (simulation?.cost_drivers ?? []).map((d) => [d.item_code, d]),
  );

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Komposisi Bahan, Kemasan &amp; Harga Supplier</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Klik ikon cari harga di tiap baris untuk membandingkan harga referensi, histori PO 180 hari, penawaran supplier, &amp; bahan pengganti.
          </p>
        </div>
        {!disabled ? (
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => onChangeLines([...lines, makeEmptyLine(lines.length)])}
            className="min-h-9 gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Bahan
          </ActionButton>
        ) : null}
      </div>

      {lines.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/30 p-6 text-center text-xs text-[var(--text-muted)]">
          Belum ada bahan di skenario ini. Tambahkan minimal 1 bahan baku, kemasan, atau sub-resep untuk melihat kalkulasi HPP real-time.
        </div>
      ) : (
        <div className="space-y-3">
          {lines.map((line, idx) => {
            const item = usableItems.find((x) => x.id === line.inventory_item_id);
            const isSubRecipe = item?.item_type === "SUB_RECIPE";
            const isEst = item ? estWeightSet.has(item.sku_code) : false;
            const isQuoteInactive = item ? inactiveQuoteSet.has(item.sku_code) : false;
            const driver = item ? costDriverMap.get(item.sku_code) : undefined;
            const refCost = Number(item?.reference_unit_cost ?? 0);
            const isZeroCost =
              Boolean(item) &&
              !isSubRecipe &&
              !line.override_unit_cost.trim() &&
              !line.selected_supplier_price_id &&
              refCost <= 0;

            return (
              <div
                key={line.key}
                className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-3"
              >
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
                  <CraftSelect
                    value={line.inventory_item_id}
                    disabled={disabled}
                    onChange={(v) => {
                      const picked = usableItems.find((x) => x.id === v);
                      updateLine(idx, {
                        inventory_item_id: v,
                        is_packaging: picked?.item_type === "PACKAGING",
                        scales_with_yield: picked?.item_type !== "PACKAGING",
                        selected_supplier_price_id: "",
                        override_unit_cost: "",
                        substitution_group_id: picked?.substitution_group_id ?? "",
                      });
                    }}
                    placeholder="Pilih bahan / kemasan / sub-resep..."
                    options={itemOptions}
                  />
                  <input
                    disabled={disabled}
                    value={line.qty_per_base_recipe}
                    onChange={(e) => updateLine(idx, { qty_per_base_recipe: e.target.value })}
                    placeholder="Qty"
                    aria-label="Jumlah bahan per resep dasar"
                    className={NUM_INPUT_CLS}
                  />
                  <div className="flex items-center gap-1.5">
                    {!isSubRecipe && line.inventory_item_id ? (
                      <button
                        type="button"
                        onClick={() => onOpenPriceDrawer(idx, line.inventory_item_id)}
                        title="Bandingkan harga supplier & substitusi"
                        aria-label="Bandingkan harga supplier dan substitusi"
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-2.5 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden xl:inline">Harga</span>
                      </button>
                    ) : null}
                    {!disabled ? (
                      <button
                        type="button"
                        onClick={() => onChangeLines(lines.filter((_, i) => i !== idx))}
                        title="Hapus baris"
                        aria-label="Hapus baris bahan"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px_auto_auto]">
                  <CraftSelect
                    value={line.substitution_group_id}
                    disabled={disabled || isSubRecipe}
                    onChange={(v) => updateLine(idx, { substitution_group_id: v })}
                    placeholder="Grup substitusi..."
                    options={sgOptions}
                  />
                  <input
                    disabled={disabled || isSubRecipe}
                    value={line.override_unit_cost}
                    onChange={(e) => updateLine(idx, { override_unit_cost: e.target.value })}
                    placeholder={isSubRecipe ? "Ekspansi sub-resep" : "Override Rp/unit"}
                    className={NUM_INPUT_CLS}
                  />
                  <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--text)]">
                    <input
                      type="checkbox"
                      disabled={disabled || isSubRecipe}
                      checked={line.is_packaging}
                      onChange={(e) =>
                        updateLine(idx, {
                          is_packaging: e.target.checked,
                          scales_with_yield: !e.target.checked,
                        })
                      }
                      className="accent-[var(--primary)]"
                    />
                    Kemasan
                  </label>
                  <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--text)]">
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={line.scales_with_yield}
                      onChange={(e) => updateLine(idx, { scales_with_yield: e.target.checked })}
                      className="accent-[var(--primary)]"
                    />
                    Skala×
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {item ? (
                    <span className="font-mono text-[var(--text-muted)] tabular-nums">
                      Satuan: {item.base_unit_code ?? "unit"} · Ref: {formatRp(item.reference_unit_cost)}
                    </span>
                  ) : null}
                  {line.selected_supplier_price_id ? (
                    <StatusBadge
                      label={isQuoteInactive ? "Quote Nonaktif/Expired (Fallback)" : "Quote Supplier Terpilih"}
                      tone={isQuoteInactive ? "warning" : "info"}
                      dot
                    />
                  ) : null}
                  {line.override_unit_cost.trim() ? (
                    <StatusBadge label="Override Manual" tone="warning" />
                  ) : null}
                  {isSubRecipe ? <StatusBadge label="Ekspansi Live 1-Level" tone="info" /> : null}
                  {isEst ? <StatusBadge label="Estimasi Berat" tone="warning" /> : null}
                  {isZeroCost ? <StatusBadge label="Biaya Rp 0" tone="danger" /> : null}
                  {driver?.cheapest_moq_pack_qty ? (
                    <StatusBadge label={`Termurah MOQ ${driver.cheapest_moq_pack_qty}`} tone="neutral" />
                  ) : null}
                  {driver && Number(driver.potential_saving_batch) > 0 ? (
                    <span className="font-mono text-[var(--success-fg)] tabular-nums">
                      Hemat s.d. {formatRp(driver.potential_saving_batch)}/batch ({driver.cheapest_label ?? "alternatif"})
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SurfaceCard>
  );
}
