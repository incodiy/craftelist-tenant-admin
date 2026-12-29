"use client";

import { CraftInspectTrigger } from "@craftelist/ui";
import {
  ActionButton,
  CheckCircle2,
  CraftSelect,
  Sparkles,
  SurfaceCard,
  XCircle,
} from "@craftelist/ui/primitives";
import type { MasterRefItem } from "@/lib/f3-api";
import type { CodeSuggestionDto, PlanSimulationOutputDto } from "@/lib/product-studio-api";
import {
  formatMinutesLabel,
  formatRp,
  FULFILLMENT_OPTIONS,
  NUM_INPUT_CLS,
  sanitizeDecimalInput,
  sanitizeIntInput,
  sanitizePercentInput,
  STUDIO_FIELD_GUIDES,
  TEXT_INPUT_CLS,
  zeroSelectInputProps,
  type PlanScenarioFormState,
} from "./plan-helpers";
import { StudioFieldLabel } from "./StudioFieldLabel";

interface PlanTargetTabProps {
  planCode: string;
  planName: string;
  categoryId: string;
  outputUnitId: string;
  estPrepMinutes: string;
  planNotes: string;
  categories: MasterRefItem[];
  units: MasterRefItem[];
  scenario: PlanScenarioFormState;
  simulation?: PlanSimulationOutputDto | null;
  codeCheck: CodeSuggestionDto | null;
  codeChecking: boolean;
  codeManual: boolean;
  disabled?: boolean;
  onPlanChange: (patch: { code?: string; name?: string; categoryId?: string; outputUnitId?: string; estPrepMinutes?: string; notes?: string }) => void;
  onGenerateCode: () => void;
  onResetCodeAuto: () => void;
  onRegenerateNotes: () => void;
  onScenarioChange: (patch: Partial<PlanScenarioFormState>) => void;
}

export function PlanTargetTab({
  planCode,
  planName,
  categoryId,
  outputUnitId,
  estPrepMinutes,
  planNotes,
  categories,
  units,
  scenario,
  simulation,
  codeCheck,
  codeChecking,
  codeManual,
  disabled = false,
  onPlanChange,
  onGenerateCode,
  onResetCodeAuto,
  onRegenerateNotes,
  onScenarioChange,
}: PlanTargetTabProps) {
  const bench = Math.round(Number(simulation?.benchmark_price_unit ?? 0));
  const rawG = Number(simulation?.raw_weight_batch_grams ?? 0);
  const bakedG = Number(simulation?.baked_weight_batch_grams ?? 0);
  const mult = Number(scenario.recipe_multiplier) || 1;
  const yld = Number(scenario.expected_yield_qty) || 1;
  const sellLo = Number(scenario.selling_price_low) || 0;

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">Identitas Rencana Produk</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Draft ini aman &amp; terisolasi dari kasir POS/Storefront sampai Anda meluncurkannya.
            </p>
          </div>
          <span className="rounded-lg bg-[var(--surface-elevated)] px-2 py-1 text-[10px] font-medium text-[var(--text-muted)]">
            Kategori &amp; satuan dari Master Data
          </span>
        </div>

        <div className="grid items-start gap-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <StudioFieldLabel htmlFor="plan-name" label="Nama Rencana Produk" required />
            <input
              id="plan-name"
              required
              disabled={disabled}
              value={planName}
              onChange={(e) => onPlanChange({ name: e.target.value })}
              placeholder="Mis. Brownies Fudge Premium"
              className={TEXT_INPUT_CLS}
            />
            <p className="text-[10.5px] text-[var(--text-muted)]">
              Kode unik otomatis direkomendasikan dari nama ini.
            </p>
          </div>

          <div className="space-y-1">
            <StudioFieldLabel
              htmlFor="plan-code"
              label="Kode Produk / Rencana"
              guide={STUDIO_FIELD_GUIDES.code}
              rightSlot={
                codeChecking ? (
                  <span className="text-[10px] text-[var(--text-muted)]">Cek DB...</span>
                ) : planCode.trim() && codeCheck ? (
                  codeCheck.is_available ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--success-fg)]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Unik &amp; tersedia
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--danger-fg)]">
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                      Sudah dipakai
                    </span>
                  )
                ) : null
              }
            />
            <div className="flex items-center gap-1.5">
              <input
                id="plan-code"
                disabled={disabled}
                value={planCode}
                onChange={(e) => onPlanChange({ code: e.target.value.toUpperCase() })}
                placeholder={planName.trim() ? "Klik Generate atau ketik..." : "Isi Nama Produk dulu..."}
                className={`${TEXT_INPUT_CLS} font-mono uppercase`}
              />
              {!disabled ? (
                <ActionButton
                  type="button"
                  variant="secondary"
                  disabled={!planName.trim() || codeChecking}
                  onClick={onGenerateCode}
                  title={planName.trim() ? "Buat kode unik otomatis dari nama produk" : "Isi Nama Rencana Produk terlebih dahulu"}
                  className="min-h-10 shrink-0 gap-1 px-3 text-[11px]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Generate
                </ActionButton>
              ) : null}
            </div>
            {!codeCheck?.is_available && codeCheck?.conflict_label ? (
              <p className="text-[10.5px] font-medium text-[var(--danger-fg)]">
                Bentrok dengan {codeCheck.conflict_label}. Klik Generate untuk alternatif unik.
              </p>
            ) : (
              <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                <span>Dicek unik ke Rencana Produk, Katalog, dan Varian Aktif.</span>
                {!disabled && codeManual && planName.trim() ? (
                  <button
                    type="button"
                    onClick={onResetCodeAuto}
                    className="shrink-0 font-semibold text-[var(--primary)] hover:underline"
                  >
                    Ikut Nama
                  </button>
                ) : null}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <StudioFieldLabel
              htmlFor="plan-cat"
              label="Kategori Produk"
              required
              guide={STUDIO_FIELD_GUIDES.category}
            />
            <CraftSelect
              id="plan-cat"
              value={categoryId}
              disabled={disabled}
              onChange={(v) => onPlanChange({ categoryId: v })}
              placeholder="Pilih kategori..."
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>

          <div className="space-y-1">
            <StudioFieldLabel
              htmlFor="plan-unit"
              label="Satuan Hasil"
              required
              guide={STUDIO_FIELD_GUIDES.outputUnit}
            />
            <CraftSelect
              id="plan-unit"
              value={outputUnitId}
              disabled={disabled}
              onChange={(v) => onPlanChange({ outputUnitId: v })}
              placeholder="Pilih satuan..."
              options={units.map((u) => ({ value: u.id, label: u.code ? `${u.name} (${u.code})` : u.name }))}
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <StudioFieldLabel
              htmlFor="plan-notes"
              label="Catatan Konsep / Target Pasar"
              rightSlot={
                !disabled ? (
                  <button
                    type="button"
                    onClick={onRegenerateNotes}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--primary)] hover:underline"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Susun Otomatis
                  </button>
                ) : null
              }
            />
            <textarea
              id="plan-notes"
              rows={2}
              disabled={disabled}
              value={planNotes}
              onChange={(e) => onPlanChange({ notes: e.target.value })}
              placeholder="Otomatis terisi dari Nama, Kode, Kategori & Satuan — bisa Anda ubah bebas..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
            />
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">
              Skala Produksi, Susut &amp; Target Harga Jual
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Arahkan kursor ke ikon <strong>(?)</strong> di tiap label untuk melihat rumus &amp; dampaknya ke HPP.
            </p>
          </div>
          {!disabled && bench > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onScenarioChange({
                    selling_price_low: String(bench),
                    selling_price_high: String(Math.round(bench * 1.15)),
                  })
                }
                className="min-h-8 rounded-lg border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-2.5 text-[10.5px] font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20"
              >
                Pakai Harga Saran ({formatRp(bench)})
              </button>
            </div>
          ) : null}
        </div>

        <div className="grid items-start gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <StudioFieldLabel
              htmlFor="scen-name"
              label="Nama Skenario"
              guide={STUDIO_FIELD_GUIDES.scenarioName}
            />
            <input
              id="scen-name"
              disabled={disabled}
              value={scenario.name}
              onChange={(e) => onScenarioChange({ name: e.target.value })}
              placeholder="Standar / Ekonomis / Premium"
              className={TEXT_INPUT_CLS}
            />
          </div>

          <CraftInspectTrigger id="cockpit-hpp">
            <div className="space-y-1">
              <StudioFieldLabel
                htmlFor="scen-mult"
                label="Skala Resep (×)"
                guide={STUDIO_FIELD_GUIDES.multiplier}
              />
              <input
                id="scen-mult"
                inputMode="decimal"
                disabled={disabled}
                value={scenario.recipe_multiplier}
                {...zeroSelectInputProps}
                onChange={(e) => onScenarioChange({ recipe_multiplier: sanitizeDecimalInput(e.target.value) })}
                className={NUM_INPUT_CLS}
              />
              <p className="text-[10.5px] text-[var(--text-muted)]">
                Bahan &ldquo;Ikut Skala&rdquo; dikali {mult}×
              </p>
            </div>
          </CraftInspectTrigger>

          <CraftInspectTrigger id="cockpit-hpp">
            <div className="space-y-1">
              <StudioFieldLabel
                htmlFor="scen-yield"
                label="Hasil / Batch (Yield)"
                guide={STUDIO_FIELD_GUIDES.yield}
              />
              <input
                id="scen-yield"
                inputMode="decimal"
                disabled={disabled}
                value={scenario.expected_yield_qty}
                {...zeroSelectInputProps}
                onChange={(e) => onScenarioChange({ expected_yield_qty: sanitizeDecimalInput(e.target.value) })}
                className={NUM_INPUT_CLS}
              />
              <p className="text-[10.5px] text-[var(--text-muted)]">
                HPP/unit = HPP batch ÷ {yld * mult}
              </p>
            </div>
          </CraftInspectTrigger>

          <CraftInspectTrigger id="cockpit-weight">
            <div className="space-y-1">
              <StudioFieldLabel
                htmlFor="scen-loss"
                label="Susut Panggang (%)"
                guide={STUDIO_FIELD_GUIDES.bakeLoss}
              />
              <input
                id="scen-loss"
                inputMode="decimal"
                disabled={disabled}
                value={scenario.bake_loss_pct}
                {...zeroSelectInputProps}
                onChange={(e) => onScenarioChange({ bake_loss_pct: sanitizePercentInput(e.target.value) })}
                placeholder="0 – 99.99"
                className={NUM_INPUT_CLS}
              />
              <p className="text-[10.5px] text-[var(--text-muted)]">
                {rawG > 0
                  ? `${rawG.toFixed(0)} g adonan → ${bakedG.toFixed(0)} g matang`
                  : "Umumnya 5–15% untuk kue/roti"}
              </p>
            </div>
          </CraftInspectTrigger>

          <div className="space-y-1">
            <StudioFieldLabel
              htmlFor="plan-prep"
              label="Estimasi Produksi (menit)"
              guide={STUDIO_FIELD_GUIDES.prepTime}
            />
            <input
              id="plan-prep"
              type="text"
              inputMode="numeric"
              disabled={disabled}
              value={estPrepMinutes}
              {...zeroSelectInputProps}
              onChange={(e) => onPlanChange({ estPrepMinutes: sanitizeIntInput(e.target.value) })}
              placeholder="0"
              className={NUM_INPUT_CLS}
            />
            <p className="text-[10.5px] text-[var(--text-muted)]">
              Setara {formatMinutesLabel(estPrepMinutes)}
            </p>
          </div>

          <div className="space-y-1">
            <StudioFieldLabel
              htmlFor="scen-fulfillment"
              label="Mode Pemenuhan"
              guide={STUDIO_FIELD_GUIDES.fulfillment}
            />
            <CraftSelect
              id="scen-fulfillment"
              value={scenario.fulfillment_mode}
              disabled={disabled}
              onChange={(v) =>
                onScenarioChange({
                  fulfillment_mode: v as PlanScenarioFormState["fulfillment_mode"],
                })
              }
              options={FULFILLMENT_OPTIONS}
            />
          </div>

          <CraftInspectTrigger id="cockpit-profit">
            <div className="space-y-1">
              <StudioFieldLabel
                htmlFor="scen-sell-lo"
                label="Harga Jual Rendah (Rp)"
                guide={STUDIO_FIELD_GUIDES.sellLow}
                align="left"
              />
              <input
                id="scen-sell-lo"
                inputMode="decimal"
                disabled={disabled}
                value={scenario.selling_price_low}
                {...zeroSelectInputProps}
                onChange={(e) => onScenarioChange({ selling_price_low: sanitizeDecimalInput(e.target.value) })}
                className={NUM_INPUT_CLS}
              />
              <p className="text-[10.5px] text-[var(--text-muted)]">
                {sellLo > 0 ? `${formatRp(sellLo)} (promo/minimum)` : "Isi untuk cek untung/rugi"}
              </p>
            </div>
          </CraftInspectTrigger>

          <CraftInspectTrigger id="cockpit-profit">
            <div className="space-y-1">
              <StudioFieldLabel
                htmlFor="scen-sell-hi"
                label="Harga Jual Tinggi (Rp)"
                guide={STUDIO_FIELD_GUIDES.sellHigh}
                rightSlot={
                  !disabled && sellLo > 0 ? (
                    <button
                      type="button"
                      onClick={() => onScenarioChange({ selling_price_high: String(sellLo) })}
                      className="text-[10px] font-semibold text-[var(--primary)] hover:underline"
                    >
                      Samakan
                    </button>
                  ) : null
                }
              />
              <input
                id="scen-sell-hi"
                inputMode="decimal"
                disabled={disabled}
                value={scenario.selling_price_high}
                {...zeroSelectInputProps}
                onChange={(e) => onScenarioChange({ selling_price_high: sanitizeDecimalInput(e.target.value) })}
                className={NUM_INPUT_CLS}
              />
              <p className={`text-[10.5px] ${Number(scenario.selling_price_high || 0) < sellLo ? "font-semibold text-[var(--danger-fg)]" : "text-[var(--text-muted)]"}`}>
                {Number(scenario.selling_price_high || 0) < sellLo
                  ? "Harus ≥ Harga Jual Rendah"
                  : "Batas atas harga jual/eceran"}
              </p>
            </div>
          </CraftInspectTrigger>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <StudioFieldLabel
                htmlFor="scen-po-w"
                label="Bobot PO"
                guide={STUDIO_FIELD_GUIDES.poWeight}
              />
              <input
                id="scen-po-w"
                type="text"
                inputMode="numeric"
                disabled={disabled}
                value={scenario.po_quota_weight}
                {...zeroSelectInputProps}
                onChange={(e) => onScenarioChange({ po_quota_weight: sanitizeIntInput(e.target.value) })}
                className={NUM_INPUT_CLS}
              />
            </div>
            <div className="space-y-1">
              <StudioFieldLabel
                htmlFor="scen-avg-qty"
                label="Qty/Order"
                guide={STUDIO_FIELD_GUIDES.avgOrderQty}
                align="right"
              />
              <input
                id="scen-avg-qty"
                type="text"
                inputMode="numeric"
                disabled={disabled}
                value={scenario.avg_order_qty}
                {...zeroSelectInputProps}
                onChange={(e) => onScenarioChange({ avg_order_qty: sanitizeIntInput(e.target.value) })}
                className={NUM_INPUT_CLS}
              />
            </div>
          </div>
        </div>
      </SurfaceCard>
    </div>
  );
}
