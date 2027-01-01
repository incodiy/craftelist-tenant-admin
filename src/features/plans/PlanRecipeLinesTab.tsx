"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ActionButton, AlertTriangle, CraftSelect, ExternalLink, Plus, Search,
  StatusBadge, SurfaceCard, Trash2, Undo2,
} from "@craftelist/ui/primitives";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import { SubstitutionGroupQuickCreateModal } from "@/components/SubstitutionGroupQuickCreateModal";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { InventoryItemDto, MasterRefItem } from "@/lib/f3-api";
import { formatUnitCostRp } from "@/lib/number-format";
import type {
  PlanSimulationOutputDto,
  SubstitutionGroupDto,
} from "@/lib/product-studio-api";
import {
  applySubGroupSelectValue, COST_SOURCE_LABELS, formatPct, formatQty, formatRp,
  makeEmptyLine, NUM_INPUT_CLS, resolveSubGroupSelectValue, sanitizeDecimalInput,
  STUDIO_FIELD_GUIDES, zeroSelectInputProps, type PlanFormLine,
} from "./plan-helpers";

function formatPickedItemSummary(item: InventoryItemDto): string {
  const unit = item.base_unit_code ?? "unit";
  const tail =
    item.item_type === "SUB_RECIPE"
      ? "Sub-Resep"
      : item.item_type === "PACKAGING"
        ? "Kemasan"
        : !item.cost_visible || item.reference_unit_cost === null
          ? "Terkunci"
          : `Ref ${formatUnitCostRp(item.reference_unit_cost)}`;
  return `${item.name} · ${unit} · ${tail}`;
}
import { StudioFieldLabel } from "./StudioFieldLabel";
import { SubstitutionAlternativesPreview } from "./SubstitutionAlternativesPreview";

interface PlanRecipeLinesTabProps {
  auth: TenantAuthOptions;
  lines: PlanFormLine[];
  itemMap: Map<string, InventoryItemDto>;
  categories: MasterRefItem[];
  substitutionGroups: SubstitutionGroupDto[];
  simulation?: PlanSimulationOutputDto | null;
  disabled?: boolean;
  onRegisterItem: (item: InventoryItemDto) => void;
  onChangeLines: (next: PlanFormLine[]) => void;
  onOpenPriceDrawer: (lineIndex: number, itemId: string) => void;
}

export function PlanRecipeLinesTab({
  auth,
  lines,
  itemMap,
  categories,
  substitutionGroups,
  simulation,
  disabled = false,
  onRegisterItem,
  onChangeLines,
  onOpenPriceDrawer,
}: PlanRecipeLinesTabProps) {
  const [quickSgLineIdx, setQuickSgLineIdx] = useState<number | null>(null);
  const [pickerLineKey, setPickerLineKey] = useState<string | null>(null);
  const [whatIfOpenKeys, setWhatIfOpenKeys] = useState<Record<string, boolean>>({});
  const [showFlowInfo, setShowFlowInfo] = useState(true);

  const pickerDisabledIds = new Set(
    lines
      .filter((l) => l.key !== pickerLineKey && l.inventory_item_id.trim().length > 0)
      .map((l) => l.inventory_item_id),
  );

  const updateLine = (idx: number, patch: Partial<PlanFormLine>) => {
    onChangeLines(lines.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleAddLine = () => {
    const newLine = makeEmptyLine(lines.length);
    // Prepend so the newest blank row appears directly under + Tambah Bahan without scrolling.
    onChangeLines([newLine, ...lines]);
    setPickerLineKey(newLine.key);
  };

  const handlePickItem = (picked: InventoryItemDto) => {
    onRegisterItem(picked);
    if (!pickerLineKey) return;
    onChangeLines(
      lines.map((row) =>
        row.key === pickerLineKey
          ? {
              ...row, inventory_item_id: picked.id,
              is_packaging: picked.item_type === "PACKAGING",
              scales_with_yield: picked.item_type !== "PACKAGING",
              selected_supplier_price_id: "", override_unit_cost: "",
              substitution_group_id: "", disable_substitution: false,
            }
          : row,
      ),
    );
  };

  const estWeightSet = new Set(simulation?.estimated_weight_items ?? []);
  const inactiveQuoteSet = new Set(simulation?.inactive_quote_items ?? []);
  const costDriverMap = new Map(
    (simulation?.cost_drivers ?? []).map((d) => [d.item_code, d]),
  );
  const lineCostMap = new Map(
    (simulation?.line_costs ?? []).map((lc) => [lc.item_code, lc]),
  );

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--text)]">
            Komposisi Bahan, Kemasan &amp; Harga Supplier
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Harga ditarik otomatis dari database. Klik <strong>Harga</strong> untuk membandingkan quote pemasok &amp; histori PO 180 hari.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10.5px]">
            <Link
              href="/catalog"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2 py-0.5 font-medium text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
            >
              Sumber: Bahan &amp; Katalog
              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
            </Link>
            <Link
              href="/masters?tab=substitution-groups"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2 py-0.5 font-medium text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
            >
              Sumber: Grup Substitusi
              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setShowFlowInfo((p) => !p)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-medium text-[var(--text-muted)] hover:text-[var(--primary)]"
            >
              {showFlowInfo ? "Sembunyikan Alur" : "Lihat Alur Data"}
            </button>
          </div>
        </div>
        {!disabled ? (
          <ActionButton
            type="button"
            variant="secondary"
            onClick={handleAddLine}
            className="min-h-9 gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Bahan
          </ActionButton>
        ) : null}
      </div>

      {showFlowInfo ? (
        <div className="rounded-xl border border-[var(--border)]/80 bg-[var(--surface-elevated)]/30 px-3 py-2 text-[11px] text-[var(--text-muted)]">
          <strong className="text-[var(--text)]">Alur Otomatis:</strong>{" "}
          Katalog Bahan → Grup Substitusi (M:N) → Penawaran Supplier &amp; PO → Simulasi HPP Terbaik / Aktif / Terburuk.
        </div>
      ) : null}

      {simulation?.all_lines_packaging_warning ? (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/50 bg-[var(--warning-bg)]/55 p-3 text-xs text-[var(--warning-fg)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Perhatian:</strong> Semua baris sedang ditandai <strong>Kemasan</strong> sehingga Berat Mentah &amp; Matang = <strong>0 g</strong>. Matikan centang Kemasan pada bahan baku pangan.
          </p>
        </div>
      ) : null}

      {lines.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/30 p-6 text-center text-xs text-[var(--text-muted)]">
          Belum ada bahan di skenario ini. Klik <strong>+ Tambah Bahan</strong> untuk mulai melihat HPP, grafik biaya, dan perbandingan harga supplier secara real-time.
        </div>
      ) : (
        <div className="space-y-3">
          {lines.map((line, idx) => {
            const item = line.inventory_item_id ? itemMap.get(line.inventory_item_id) : undefined;
            const isSubRecipe = item?.item_type === "SUB_RECIPE";
            const unitLabel = item?.base_unit_code ?? "unit";
            const isRawMarkedPkg =
              Boolean(item) && item?.item_type === "RAW_MATERIAL" && line.is_packaging;
            const isEst = item ? estWeightSet.has(item.sku_code) : false;
            const isQuoteInactive = item ? inactiveQuoteSet.has(item.sku_code) : false;
            const driver = item ? costDriverMap.get(item.sku_code) : undefined;
            const lc = item ? lineCostMap.get(item.sku_code) : undefined;
            const refCost = item?.cost_visible && item.reference_unit_cost !== null ? Number(item.reference_unit_cost) : null;
            const isZeroCost =
              Boolean(item) &&
              !isSubRecipe &&
              !line.override_unit_cost.trim() &&
              !line.selected_supplier_price_id &&
              refCost !== null &&
              refCost <= 0;

            const defaultSgObj = substitutionGroups.find((g) => g.id === item?.substitution_group_id);
            const effectiveSgId = line.disable_substitution
              ? ""
              : line.substitution_group_id || item?.substitution_group_id || "";
            const effectiveSgObj = substitutionGroups.find((g) => g.id === effectiveSgId);
            const defaultLabel = defaultSgObj
              ? `Ikut Default Item (${defaultSgObj.name})`
              : "Ikut Default Item (Tidak ada)";
            const sgOptions = [
              { value: "__DEFAULT__", label: defaultLabel },
              { value: "__DISABLED__", label: "Kunci Tanpa Substitusi (Wajib Bahan Ini)" },
              ...substitutionGroups.map((g) => ({ value: g.id, label: g.name })),
            ];
            const whatIfOpen = Boolean(whatIfOpenKeys[line.key] || line.override_unit_cost.trim());

            return (
              <div
                key={line.key}
                className={`space-y-3 rounded-2xl border p-3.5 transition ${
                  isRawMarkedPkg
                    ? "border-[var(--warning)]/55 bg-[var(--warning-bg)]/20"
                    : "border-[var(--border)] bg-[var(--surface-elevated)]/35"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/60 pb-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--primary)]/15 font-mono text-[10px] font-bold text-[var(--primary)]">
                      {idx + 1}
                    </span>
                    <span className="truncate text-xs font-bold text-[var(--text)]">
                      {item ? item.name : "Pilih bahan terlebih dahulu"}
                    </span>
                    {item ? (
                      <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {item.sku_code}
                      </span>
                    ) : null}
                  </div>
                  {lc ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {formatQty(lc.total_qty)} {unitLabel} × {formatUnitCostRp(lc.active_unit_cost)}
                      </span>
                      <span className="rounded-lg bg-[var(--primary)]/12 px-2 py-0.5 font-mono font-bold tabular-nums text-[var(--primary)]">
                        {formatRp(lc.batch_cost)} ({formatPct(lc.share_pct)})
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_130px_auto]">
                  <div className="min-w-0 space-y-1">
                    <StudioFieldLabel label="Bahan / Kemasan / Sub-Resep" />
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setPickerLineKey(line.key)}
                      className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-left text-xs transition hover:border-[var(--primary)]/60 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className={`min-w-0 truncate ${item ? "font-medium text-[var(--text)]" : "text-[var(--text-muted)]"}`}>
                        {item ? formatPickedItemSummary(item) : "Klik untuk memilih bahan dari tabel..."}
                      </span>
                      <Search className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <StudioFieldLabel
                      label={`Jumlah (${unitLabel})`}
                      guide={STUDIO_FIELD_GUIDES.qty}
                    />
                    <div className="relative">
                      <input
                        inputMode="decimal" disabled={disabled} value={line.qty_per_base_recipe}
                        {...zeroSelectInputProps}
                        onChange={(e) => updateLine(idx, { qty_per_base_recipe: sanitizeDecimalInput(e.target.value) })}
                        placeholder="0" aria-label={`Jumlah bahan dalam ${unitLabel}`}
                        className={`${NUM_INPUT_CLS} pr-11`}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                        {unitLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-end gap-1.5">
                    {!isSubRecipe && line.inventory_item_id ? (
                      <button
                        type="button"
                        onClick={() => onOpenPriceDrawer(idx, line.inventory_item_id)}
                        title="Bandingkan harga supplier & substitusi"
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-3 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Harga</span>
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

                <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <StudioFieldLabel label="Grup Substitusi" guide={STUDIO_FIELD_GUIDES.subGroup} />
                      {!disabled && !isSubRecipe ? (
                        <button type="button" onClick={() => setQuickSgLineIdx(idx)} className="text-[10.5px] font-semibold text-[var(--primary)] hover:underline">
                          + Buat Grup
                        </button>
                      ) : null}
                    </div>
                    <CraftSelect
                      value={resolveSubGroupSelectValue(line)}
                      disabled={disabled || isSubRecipe}
                      onChange={(v) => updateLine(idx, applySubGroupSelectValue(v))}
                      placeholder="Pilih mode substitusi..."
                      options={sgOptions}
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <StudioFieldLabel label="Harga Aktif (DB)" align="left" />
                    <div className="flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px]">
                      <span className="font-mono font-bold tabular-nums text-[var(--text)]">
                        {lc
                          ? `${formatUnitCostRp(lc.active_unit_cost)}/${unitLabel}`
                          : isSubRecipe
                            ? "Auto Sub-Resep"
                            : item
                              ? !item.cost_visible || item.reference_unit_cost === null
                                ? "Terkunci"
                                : `${formatUnitCostRp(item.reference_unit_cost)}/${unitLabel}`
                              : "-"}
                      </span>
                      {!disabled && !isSubRecipe && item ? (
                        <button
                          type="button"
                          onClick={() => setWhatIfOpenKeys((prev) => ({ ...prev, [line.key]: !whatIfOpen }))}
                          className="rounded-md border border-[var(--border)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/10"
                        >
                          {whatIfOpen ? "Tutup" : "What-If"}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <StudioFieldLabel label="Kemasan" guide={STUDIO_FIELD_GUIDES.isPackaging} align="right" />
                    <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--text)]">
                      <input type="checkbox" disabled={disabled || isSubRecipe} checked={line.is_packaging} onChange={(e) => updateLine(idx, { is_packaging: e.target.checked, scales_with_yield: !e.target.checked })} className="accent-[var(--primary)]" />
                      Ya
                    </label>
                  </div>

                  <div className="space-y-1">
                    <StudioFieldLabel label="Ikut Skala" guide={STUDIO_FIELD_GUIDES.scalesWithYield} align="right" />
                    <label className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--text)]">
                      <input type="checkbox" disabled={disabled} checked={line.scales_with_yield} onChange={(e) => updateLine(idx, { scales_with_yield: e.target.checked })} className="accent-[var(--primary)]" />
                      Ya
                    </label>
                  </div>
                </div>

                {whatIfOpen && !isSubRecipe ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[var(--primary)]/45 bg-[var(--primary)]/5 px-3 py-2 text-xs">
                    <span className="font-semibold text-[var(--text)]">Simulasi Harga Lain (What-If):</span>
                    <input
                      inputMode="decimal"
                      disabled={disabled}
                      value={line.override_unit_cost}
                      {...zeroSelectInputProps}
                      onChange={(e) => updateLine(idx, { override_unit_cost: sanitizeDecimalInput(e.target.value) })}
                      placeholder={`Rp/${unitLabel}`}
                      className="min-h-8 w-36 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
                    />
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Tidak mengubah harga master DB; kosongkan untuk kembali ke harga otomatis DB.
                    </span>
                  </div>
                ) : null}

                {item && !isSubRecipe ? (
                  <SubstitutionAlternativesPreview
                    activeGroup={effectiveSgObj}
                    currentItemId={item.id}
                    baseUnitCode={unitLabel}
                    disableSubstitution={line.disable_substitution}
                    disabled={disabled}
                    onSwapItem={(newId) =>
                      updateLine(idx, {
                        inventory_item_id: newId,
                        selected_supplier_price_id: "",
                        override_unit_cost: "",
                      })
                    }
                  />
                ) : null}

                {isRawMarkedPkg ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/45 bg-[var(--warning-bg)]/50 px-3 py-2 text-[11px] text-[var(--warning-fg)]">
                    <span>
                      <strong>{item?.name}</strong> bertipe <strong>Bahan Baku</strong>, tetapi dicentang <strong>Kemasan</strong> sehingga beratnya tidak dihitung.
                    </span>
                    {!disabled ? (
                      <button type="button" onClick={() => updateLine(idx, { is_packaging: false, scales_with_yield: true })} className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface)] px-2 py-1 text-[10.5px] font-bold text-[var(--text)] shadow-sm hover:opacity-90">
                        <Undo2 className="h-3 w-3" aria-hidden="true" />
                        Kembalikan ke Bahan
                      </button>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {lc ? (
                    <StatusBadge
                      label={`Aktif: ${COST_SOURCE_LABELS[lc.active_source] ?? lc.active_source}`}
                      tone={lc.active_source === "OVERRIDE" ? "warning" : "info"}
                      dot
                    />
                  ) : null}
                  {line.selected_supplier_price_id && isQuoteInactive ? (
                    <StatusBadge label="Quote Nonaktif/Expired (Fallback)" tone="warning" dot />
                  ) : null}
                  {isEst ? <StatusBadge label="Estimasi Berat" tone="warning" /> : null}
                  {isZeroCost ? <StatusBadge label="Biaya Rp 0" tone="danger" /> : null}
                  {driver?.cheapest_moq_pack_qty ? (
                    <StatusBadge
                      label={
                        driver.cheapest_moq_exceeds_batch
                          ? `MOQ ${formatQty(driver.cheapest_moq_pack_qty)} > Qty Batch`
                          : `Termurah MOQ ${formatQty(driver.cheapest_moq_pack_qty)}`
                      }
                      tone={driver.cheapest_moq_exceeds_batch ? "warning" : "neutral"}
                    />
                  ) : null}
                  {driver && Number(driver.potential_saving_batch) > 0 ? (
                    <span className="font-mono text-[var(--success-fg)] tabular-nums">
                      {driver.cheapest_is_substitution
                        ? "Hemat via Substitusi (beda bahan)"
                        : "Hemat dari Supplier (bahan sama)"}
                      : {formatRp(driver.potential_saving_batch)}/batch ({driver.cheapest_label ?? "alternatif"})
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <InventoryItemPickerModal open={pickerLineKey !== null} auth={auth} categories={categories} disabledIds={pickerDisabledIds} onClose={() => setPickerLineKey(null)} onSelect={handlePickItem} />
      <SubstitutionGroupQuickCreateModal
        open={quickSgLineIdx !== null} auth={auth} onClose={() => setQuickSgLineIdx(null)}
        onCreated={(created) => { if (quickSgLineIdx !== null) updateLine(quickSgLineIdx, { substitution_group_id: created.id, disable_substitution: false }); }}
      />
    </SurfaceCard>
  );
}
