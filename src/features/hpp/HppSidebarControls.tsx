"use client";

import { CraftInspectTrigger } from "@craftelist/ui";
import {
  ActionButton,
  CraftSelect,
  InfoTooltip,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { formatCleanDecimal, formatUnitCostRp } from "@/lib/number-format";
import type { RecipeDto, RecipeHppContextDto } from "@/lib/recipes-api";
import type { HppOverrideFormState } from "./hpp-utils";

const NUM_INPUT =
  "mt-1 min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 font-mono text-sm tabular-nums";
const OH_INPUT =
  "min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 font-mono text-xs tabular-nums";

const TIER_LABEL: Record<string, string> = {
  PREMIUM: "Premium",
  STANDARD: "Standar",
  ECONOMY: "Ekonomis",
};

interface HppSidebarControlsProps {
  activeRecipe?: RecipeDto;
  ctx?: RecipeHppContextDto;
  overrides: HppOverrideFormState;
  variantId: string;
  lineSubs: Record<string, string>;
  quoteOverrides: Record<string, string>;
  inlineError: string | null;
  onOpenPicker: () => void;
  onChangeOverrides: (patch: Partial<HppOverrideFormState>) => void;
  onChangeVariant: (id: string) => void;
  onChangeLineSub: (skuCode: string, replacementItemId: string) => void;
  onChangeQuoteOverride: (itemId: string, quoteId: string) => void;
}

export function HppSidebarControls({
  activeRecipe,
  ctx,
  overrides,
  variantId,
  lineSubs,
  quoteOverrides,
  inlineError,
  onOpenPicker,
  onChangeOverrides,
  onChangeVariant,
  onChangeLineSub,
  onChangeQuoteOverride,
}: HppSidebarControlsProps) {
  const ingWithControls = (ctx?.ingredients ?? []).filter(
    (ing) => ing.substitution_candidates.length > 0 || ing.supplier_quotes.length > 0 || ing.po_min_unit_cost,
  );
  const variantOptions = (ctx?.variants ?? []).map((v) => ({
    value: v.id,
    label: `${v.sku_code} — ${v.name} (Rp ${Math.round(Number(v.selling_price)).toLocaleString("id-ID")})`,
  }));

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--text)]">Parameter Simulasi</h2>
        {activeRecipe ? (
          <StatusBadge
            label={activeRecipe.is_active ? `Aktif v${activeRecipe.version}` : `Arsip v${activeRecipe.version}`}
            tone={activeRecipe.is_active ? "success" : "neutral"}
          />
        ) : null}
      </div>

      <div className="space-y-3">
        <CraftInspectTrigger id="kpi-hpp-unit">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[var(--text-muted)]">1. Resep / SKU</span>
            <button
              type="button"
              onClick={onOpenPicker}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-left transition hover:border-[var(--primary)]/60"
            >
              <span className="min-w-0">
                <span className="block truncate font-mono text-[11px] font-bold text-[var(--primary)]">
                  {activeRecipe ? activeRecipe.output_item_sku : "Belum dipilih"}
                </span>
                <span className="block truncate text-xs font-semibold text-[var(--text)]">
                  {activeRecipe ? activeRecipe.name : "Klik untuk mencari resep..."}
                </span>
              </span>
              <span className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-semibold text-[var(--text)]">
                Ganti
              </span>
            </button>
          </div>
        </CraftInspectTrigger>

        {variantOptions.length > 1 ? (
          <CraftSelect
            id="sim-variant"
            label="Varian Harga Jual"
            value={variantId || variantOptions[0]?.value || ""}
            onChange={onChangeVariant}
            options={variantOptions}
          />
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <CraftInspectTrigger id="kpi-hpp-unit">
            <div>
              <div className="flex items-center gap-1">
                <label htmlFor="sim-mult" className="text-xs font-semibold text-[var(--text-muted)]">Skala (x)</label>
                <InfoTooltip content="Mengalikan bahan bertanda 'Ikut Skala'. Kosongkan untuk default resep." />
              </div>
              <FormattedNumberInput
                id="sim-mult"
                value={overrides.multOverride}
                allowDecimal
                onValueChange={(v) => onChangeOverrides({ multOverride: v })}
                placeholder={activeRecipe?.base_recipe_multiplier ?? "1"}
                className={NUM_INPUT}
              />
            </div>
          </CraftInspectTrigger>

          <div>
            <div className="flex items-center gap-1">
              <label htmlFor="sim-loss" className="text-xs font-semibold text-[var(--text-muted)]">Susut (%)</label>
              <InfoTooltip content="Simulasi susut panggang/uap (< 100%). Mengurangi berat matang & menaikkan biaya/100g." />
            </div>
            <FormattedNumberInput
              id="sim-loss"
              value={overrides.bakeLossOverride}
              allowDecimal
              onValueChange={(v) => onChangeOverrides({ bakeLossOverride: v })}
              placeholder={activeRecipe?.bake_loss_pct ?? "0"}
              className={NUM_INPUT}
            />
          </div>
        </div>

        <CraftInspectTrigger id="kpi-net-profit">
          <div>
            <div className="flex items-center gap-1">
              <label htmlFor="sim-sell" className="text-xs font-semibold text-[var(--text-muted)]">Simulasi Harga Jual (Rp)</label>
              <InfoTooltip content="Uji untung/rugi terhadap harga jual tertentu tanpa mengubah harga katalog aktif." />
            </div>
            <FormattedNumberInput
              id="sim-sell"
              value={overrides.sellOverride}
              allowDecimal={false}
              onValueChange={(v) => onChangeOverrides({ sellOverride: v })}
              placeholder="Kosong = ikut harga varian aktif"
              className={NUM_INPUT}
            />
          </div>
        </CraftInspectTrigger>
      </div>

      {ingWithControls.length > 0 ? (
        <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
          <div className="flex items-center gap-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Substitusi M:N &amp; Quote Supplier
            </p>
            <InfoTooltip
              widthClass="w-72"
              content="Pilih bahan pengganti per baris (bebas tabrakan jika 2 bahan berada di 1 grup) atau pilih penawaran harga supplier aktif untuk simulasi."
            />
          </div>
          <div className="space-y-3">
            {ingWithControls.map((ing) => {
              const seenIds = new Set<string>();
              const subOptions = [
                { value: "", label: `Default: ${ing.item_name} (${formatUnitCostRp(ing.reference_unit_cost)})` },
                ...ing.substitution_candidates
                  .filter((c) => {
                    if (seenIds.has(c.inventory_item_id)) return false;
                    seenIds.add(c.inventory_item_id);
                    return true;
                  })
                  .map((c) => {
                    const ratioTxt =
                      c.substitution_ratio !== "1" && c.substitution_ratio !== "1.0000"
                        ? ` · ${formatCleanDecimal(c.substitution_ratio, 2)}×`
                        : "";
                    const quoteTxt = c.best_quote_unit_cost
                      ? ` · Quote ${formatUnitCostRp(c.best_quote_unit_cost)}`
                      : "";
                    return {
                      value: c.inventory_item_id,
                      label: `[${c.substitution_group_name}] ${c.name} · ${TIER_LABEL[c.quality_tier] ?? c.quality_tier}${ratioTxt} · ${formatUnitCostRp(c.effective_unit_cost)}${quoteTxt}`,
                    };
                  }),
              ];
              const quoteOptions = [
                { value: "", label: `Patokan (${formatUnitCostRp(ing.reference_unit_cost)}/${ing.unit_code})` },
                ...ing.supplier_quotes.map((q) => ({
                  value: q.id,
                  label: `${q.supplier_name}${q.is_preferred ? " ★" : ""} · ${formatUnitCostRp(q.unit_price_base)}/${ing.unit_code}`,
                })),
              ];
              const activeSubId = lineSubs[ing.sku_code] ?? "";

              return (
                <div
                  key={ing.inventory_item_id}
                  className="space-y-2 rounded-xl border border-[var(--border)]/80 bg-[var(--surface-elevated)]/30 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-bold text-[var(--text)]">
                      <span className="font-mono text-[var(--primary)]">{ing.sku_code}</span> · {ing.item_name}
                    </span>
                    {ing.po_min_unit_cost ? (
                      <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                        {(() => {
                          const lo = formatUnitCostRp(ing.po_min_unit_cost);
                          const hi = formatUnitCostRp(ing.po_max_unit_cost ?? ing.po_min_unit_cost);
                          return lo === hi ? `PO ${lo}` : `PO ${lo}–${hi}`;
                        })()}
                      </span>
                    ) : null}
                  </div>
                  {ing.substitution_candidates.length > 0 ? (
                    <CraftSelect
                      id={`sub-${ing.sku_code}`}
                      label="Substitusi"
                      value={activeSubId}
                      onChange={(v) => onChangeLineSub(ing.sku_code, v)}
                      options={subOptions}
                    />
                  ) : null}
                  {!activeSubId && ing.supplier_quotes.length > 0 ? (
                    <CraftSelect
                      id={`quote-${ing.sku_code}`}
                      label="Harga Supplier"
                      value={quoteOverrides[ing.inventory_item_id] ?? ""}
                      onChange={(v) => onChangeQuoteOverride(ing.inventory_item_id, v)}
                      options={quoteOptions}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="border-t border-[var(--border)] pt-3">
        <div className="mb-2.5 flex items-center gap-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Override Overhead &amp; Margin (%)
          </p>
          <InfoTooltip content="Kosongkan untuk mengikuti nilai resep DB. Rentang wajib 0–1000% dan Tinggi ≥ Rendah." />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: "oh-l-lo", label: "Tenaga Rendah (%)", val: overrides.laborLow, key: "laborLow" as const, ph: activeRecipe?.labor_low_pct ?? "20", target: "kpi-take-home" },
            { id: "oh-l-hi", label: "Tenaga Tinggi (%)", val: overrides.laborHigh, key: "laborHigh" as const, ph: activeRecipe?.labor_high_pct ?? "30", target: "kpi-hpp-unit" },
            { id: "oh-o-lo", label: "Ops Rendah (%)", val: overrides.opsLow, key: "opsLow" as const, ph: activeRecipe?.ops_low_pct ?? "10", target: "kpi-hpp-unit" },
            { id: "oh-o-hi", label: "Ops Tinggi (%)", val: overrides.opsHigh, key: "opsHigh" as const, ph: activeRecipe?.ops_high_pct ?? "20", target: "kpi-hpp-unit" },
            { id: "oh-risk", label: "Risiko (%)", val: overrides.riskPct, key: "riskPct" as const, ph: activeRecipe?.risk_pct ?? "5", target: "kpi-hpp-unit" },
            { id: "oh-p-lo", label: "Profit Rendah (%)", val: overrides.profitLow, key: "profitLow" as const, ph: activeRecipe?.profit_low_pct ?? "30", target: "kpi-rec-price" },
          ].map((f) => (
            <CraftInspectTrigger key={f.id} id={f.target}>
              <div className="space-y-1">
                <label htmlFor={f.id} className="block text-[11px] font-semibold text-[var(--text-muted)]">{f.label}</label>
                <FormattedNumberInput
                  id={f.id}
                  value={f.val}
                  allowDecimal
                  onValueChange={(v) => onChangeOverrides({ [f.key]: v })}
                  placeholder={f.ph}
                  className={OH_INPUT}
                />
              </div>
            </CraftInspectTrigger>
          ))}
          <div className="col-span-2">
            <CraftInspectTrigger id="kpi-rec-price">
              <div className="space-y-1">
                <label htmlFor="oh-p-hi" className="block text-[11px] font-semibold text-[var(--text-muted)]">Profit Tinggi (%)</label>
                <FormattedNumberInput
                  id="oh-p-hi"
                  value={overrides.profitHigh}
                  allowDecimal
                  onValueChange={(v) => onChangeOverrides({ profitHigh: v })}
                  placeholder={activeRecipe?.profit_high_pct ?? "50"}
                  className={OH_INPUT}
                />
              </div>
            </CraftInspectTrigger>
          </div>
        </div>
        {inlineError ? (
          <p role="alert" className="mt-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-bg)]/50 px-2.5 py-1.5 text-[11px] font-medium text-[var(--danger-fg)]">
            {inlineError}
          </p>
        ) : null}
        <ActionButton
          type="button"
          variant="secondary"
          onClick={onOpenPicker}
          className="mt-3 min-h-9 w-full justify-center text-[11px]"
        >
          Cari Resep Lain
        </ActionButton>
      </div>
    </SurfaceCard>
  );
}
