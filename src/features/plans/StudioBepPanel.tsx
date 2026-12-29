"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ChevronDown, ChevronUp, ErrorState, ExternalLink,
  InfoTooltip, SkeletonBlock, StatusBadge, TrendingUp,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  getProductPlanBepDefaults, previewProductPlanBep,
  type BepProjectionOutputDto, type PlanSimulationOutputDto,
} from "@/lib/product-studio-api";
import {
  formatRp, NUM_INPUT_CLS, sanitizeDecimalInput, sanitizeIntInput,
  sanitizePercentInput, zeroSelectInputProps,
} from "./plan-helpers";
import { buildBepPreviewPayload } from "./studio-enh13-helpers";
import { computeEqualSharePct, type BepConfigFormState } from "./studio-enh14-helpers";
import { StudioBepFormulaBox } from "./StudioBepFormulaBox";

export { buildBepPreviewPayload } from "./studio-enh13-helpers";

const SHARE_PRESETS = ["5", "10", "20", "100"];
const CADENCE_LABEL: Record<string, string> = { MONTHLY: "/bln", QUARTERLY: "/3 bln", YEARLY: "/thn" };

interface StudioBepPanelProps {
  auth: TenantAuthOptions;
  simulation: PlanSimulationOutputDto;
  explorePrice: number;
  bepConfig: BepConfigFormState;
  onChangeBepConfig: (patch: Partial<BepConfigFormState>) => void;
}

/**
 * Collapsible 3-layer BEP & Payback panel synced to `explorePrice`, live DB
 * `recurring_expenses` & `capex_assets`, with direct management links & formula breakdown.
 */
export function StudioBepPanel({
  auth,
  simulation,
  explorePrice,
  bepConfig,
  onChangeBepConfig,
}: StudioBepPanelProps) {
  const [open, setOpen] = useState(false);
  const [showRecItems, setShowRecItems] = useState(false);
  const [bepData, setBepData] = useState<BepProjectionOutputDto | null>(null);
  const [bepLoading, setBepLoading] = useState(false);
  const [bepError, setBepError] = useState<Error | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const defaultsQ = useQuery({
    queryKey: ["tenant", "product-plans", "bep-defaults", auth.tenantId],
    queryFn: () => getProductPlanBepDefaults(auth),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 60_000,
  });

  const defaults = defaultsQ.data?.data;
  const resolvedMonthlyFixed = useMemo(() => {
    if (bepConfig.monthlyFixedCostOverride !== null) return bepConfig.monthlyFixedCostOverride;
    return defaults?.recurring_available ? defaults.recurring_expenses_monthly : "0";
  }, [bepConfig.monthlyFixedCostOverride, defaults]);

  const effectiveSelectedCapexIds = useMemo(() => {
    if (bepConfig.selectedCapexIds !== null) return bepConfig.selectedCapexIds;
    return (defaults?.capex_assets ?? []).map((a) => a.id);
  }, [bepConfig.selectedCapexIds, defaults]);

  const effectiveCapitalInput = useMemo(() => {
    if (bepConfig.capitalMode === "manual") return bepConfig.manualCapital.trim() || "0";
    const total = (defaults?.capex_assets ?? [])
      .filter((a) => effectiveSelectedCapexIds.includes(a.id))
      .reduce((acc, a) => acc + (Number(a.acquisition_cost) || 0), 0);
    return String(Math.round(total));
  }, [bepConfig.capitalMode, bepConfig.manualCapital, defaults, effectiveSelectedCapexIds]);

  const payload = useMemo(
    () =>
      buildBepPreviewPayload({
        simulation,
        sellingPriceUnit: explorePrice,
        monthlyFixedCost: resolvedMonthlyFixed,
        expenseSharePct: bepConfig.expenseSharePct,
        capitalAmount: effectiveCapitalInput,
        capitalSharePct: bepConfig.capitalSharePct,
        dailyTargetUnits: bepConfig.dailyTargetUnits,
        targetPaybackMonths: bepConfig.targetPaybackMonths,
        daysPerMonth: bepConfig.daysPerMonth,
        paybackAfterFixedBep: bepConfig.paybackAfterFixedBep,
      }),
    [simulation, explorePrice, resolvedMonthlyFixed, effectiveCapitalInput, bepConfig],
  );

  useEffect(() => {
    if (!auth.token || !auth.tenantId) return;
    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setBepLoading(true);
      setBepError(null);
      previewProductPlanBep(auth, payload, ctrl.signal)
        .then((res) => { if (!ctrl.signal.aborted) { setBepData(res.data); setBepLoading(false); } })
        .catch((err) => {
          if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
          setBepError(err instanceof Error ? err : new Error("Gagal menghitung proyeksi BEP."));
          setBepLoading(false);
        });
    }, 250);
    return () => { window.clearTimeout(timer); abortRef.current?.abort(); };
  }, [auth, payload, retryTick]);

  const toggleCapex = (id: string) => {
    const next = effectiveSelectedCapexIds.includes(id)
      ? effectiveSelectedCapexIds.filter((x) => x !== id)
      : [...effectiveSelectedCapexIds, id];
    onChangeBepConfig({ selectedCapexIds: next });
  };

  const equalShare = computeEqualSharePct(defaults?.active_product_count ?? 1);
  const daysNum = Math.min(31, Math.max(1, Math.floor(Number(bepConfig.daysPerMonth) || 30)));
  const nonPositive = bepData?.monthly_ops_status === "NON_POSITIVE_MARGIN" || bepData?.payback_status === "NON_POSITIVE_MARGIN";

  const renderSharePresets = (field: "expenseSharePct" | "capitalSharePct") => (
    <div className="flex flex-wrap items-center gap-1">
      {SHARE_PRESETS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChangeBepConfig({ [field]: p })}
          className={`rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold transition ${bepConfig[field] === p ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]" : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)]/50"}`}
        >
          {p}%
        </button>
      ))}
      {defaults && defaults.active_product_count > 1 ? (
        <button
          type="button"
          onClick={() => onChangeBepConfig({ [field]: equalShare })}
          title={`Bagi rata ke ${defaults.active_product_count} produk aktif (${equalShare}%)`}
          className={`rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold transition ${bepConfig[field] === equalShare ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]" : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)]/50"}`}
        >
          Bagi Rata ({equalShare}%)
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-[var(--surface-elevated)]/60"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-[var(--text)]">
          <TrendingUp className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
          <span className="truncate">Proyeksi Balik Modal (BEP)</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {bepData?.bep_batch_units != null ? <StatusBadge label={`Batch ${bepData.bep_batch_units} unit`} tone="info" /> : null}
          {open ? <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
        </span>
      </button>

      {open ? (
        <div className="space-y-3 border-t border-[var(--border)]/70 p-3 text-[11px]">
          {defaultsQ.isLoading ? <SkeletonBlock className="h-16 w-full rounded-xl" /> : null}
          {defaultsQ.isError ? <ErrorState message={defaultsQ.error.message} onRetry={() => void defaultsQ.refetch()} /> : null}
          {bepError ? <ErrorState message={bepError.message} onRetry={() => setRetryTick((t) => t + 1)} /> : null}

          {nonPositive ? (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/45 bg-[var(--danger-bg)]/55 p-2.5 text-[var(--danger-fg)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <p><strong>Tidak akan balik modal pada harga ini.</strong> Naikkan harga jual di atas HPP High ({formatRp(simulation.active_hpp_unit_high)}).</p>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-[var(--border)]/80 bg-[var(--surface)] p-2">
              <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                <span>1. BEP / Batch</span>
                <InfoTooltip align="left" title="Titik Impas 1 Batch" content={<p className="text-[11px]">ceil(HPP Batch High ÷ Harga Jual) = unit minimal agar modal 1× produksi kembali.</p>} />
              </div>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[var(--text)]">{bepData?.bep_batch_units != null ? `${bepData.bep_batch_units} unit` : "—"}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)]/80 bg-[var(--surface)] p-2">
              <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                <span>2. BEP Ops / Bln</span>
                <InfoTooltip align="right" title="Anti Double-Counting" content={<p className="text-[11px]">Memakai Margin Kontribusi (Harga − Biaya Variabel Bahan+Kemasan), bukan HPP Full.</p>} />
              </div>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[var(--text)]">{bepData?.bep_monthly_units != null ? `${bepData.bep_monthly_units} unit/bln` : "—"}</p>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--border)]/70 bg-[var(--surface)] p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-semibold text-[var(--text)]">Beban Tetap Bulanan</span>
              <Link href="/finance/gl?tab=assets" target="_blank" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--primary)] hover:underline">
                Kelola Beban Rutin
                <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
              </Link>
            </div>
            <p className="text-[9.5px] text-[var(--text-muted)]">
              {defaults?.recurring_available ? "Sumber: Live DB Keuangan (QUARTERLY÷3, YEARLY÷12)" : (defaults?.recurring_unavailable_reason ?? "Input manual biaya tetap bulanan")}
            </p>
            {defaults?.recurring_items?.length ? (
              <div className="rounded-md border border-[var(--border)]/60 bg-[var(--surface-elevated)]/30">
                <button type="button" onClick={() => setShowRecItems((v) => !v)} className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--primary)]">
                  <span>{defaults.recurring_items.length} komponen beban aktif</span>
                  {showRecItems ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
                {showRecItems ? (
                  <ul className="space-y-0.5 border-t border-[var(--border)]/50 px-2 py-1.5 text-[10px]">
                    {defaults.recurring_items.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[var(--text)]">{r.name}</span>
                        <span className="shrink-0 font-mono tabular-nums text-[var(--text-muted)]">
                          {formatRp(r.monthly_amount)}/bln{r.cadence !== "MONTHLY" ? ` (asal ${formatRp(r.raw_amount)}${CADENCE_LABEL[r.cadence] ?? ""})` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <div className="grid grid-cols-[minmax(0,1fr)_82px] gap-2">
              <FormattedNumberInput value={resolvedMonthlyFixed} onValueChange={(raw) => onChangeBepConfig({ monthlyFixedCostOverride: raw })} aria-label="Biaya tetap bulanan" className={NUM_INPUT_CLS} />
              <div className="relative">
                <input inputMode="decimal" value={bepConfig.expenseSharePct} {...zeroSelectInputProps} onChange={(e) => onChangeBepConfig({ expenseSharePct: sanitizePercentInput(e.target.value) })} aria-label="Porsi beban produk persen" className={`${NUM_INPUT_CLS} pr-6`} />
                <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 font-mono text-[10px] text-[var(--text-muted)]">%</span>
              </div>
            </div>
            {renderSharePresets("expenseSharePct")}
            <dl className="grid grid-cols-2 gap-1.5 border-t border-[var(--border)]/50 pt-1.5 text-[10px]">
              <div><dt className="text-[var(--text-muted)]">Beban produk ini</dt><dd className="font-mono font-semibold tabular-nums text-[var(--text)]">{formatRp(bepData?.allocated_monthly_fixed_cost)}</dd></div>
              <div className="text-right"><dt className="text-[var(--text-muted)]">Margin kontribusi</dt><dd className="font-mono font-semibold tabular-nums text-[var(--text)]">{formatRp(bepData?.contribution_margin_unit)}/unit</dd></div>
            </dl>
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--border)]/70 bg-[var(--surface)] p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-semibold text-[var(--text)]">3. Modal / CapEx Payback</span>
              <Link href="/finance/capex" target="_blank" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--primary)] hover:underline">
                Kelola Aset CapEx
                <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9.5px] text-[var(--text-muted)]">Centang hanya berlaku untuk simulasi ini.</span>
              <div className="flex shrink-0 gap-1 text-[10px]">
                <button type="button" onClick={() => onChangeBepConfig({ capitalMode: "capex" })} className={`rounded px-1.5 py-0.5 font-semibold ${bepConfig.capitalMode === "capex" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "border border-[var(--border)] text-[var(--text-muted)]"}`}>Aset DB</button>
                <button type="button" onClick={() => onChangeBepConfig({ capitalMode: "manual" })} className={`rounded px-1.5 py-0.5 font-semibold ${bepConfig.capitalMode === "manual" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "border border-[var(--border)] text-[var(--text-muted)]"}`}>Manual</button>
              </div>
            </div>

            {bepConfig.capitalMode === "capex" ? (
              defaults?.capex_assets.length ? (
                <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                  {defaults.capex_assets.map((asset) => (
                    <label key={asset.id} className="flex cursor-pointer items-center justify-between gap-2 text-[10.5px]">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <input type="checkbox" checked={effectiveSelectedCapexIds.includes(asset.id)} onChange={() => toggleCapex(asset.id)} className="accent-[var(--primary)]" />
                        <span className="truncate text-[var(--text)]">{asset.name}</span>
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-[var(--text-muted)]">{formatRp(asset.acquisition_cost)}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-[var(--text-muted)]">Belum ada aset CapEx di DB — gunakan mode Manual atau tambah di Kelola Aset CapEx.</p>
              )
            ) : (
              <FormattedNumberInput value={bepConfig.manualCapital} onValueChange={(raw) => onChangeBepConfig({ manualCapital: raw })} placeholder="Modal launching produk baru (Rp)" aria-label="Modal launching produk baru" className={NUM_INPUT_CLS} />
            )}

            <dl className="grid grid-cols-2 gap-1.5 border-t border-[var(--border)]/50 pt-1.5 text-[10px]">
              <div><dt className="text-[var(--text-muted)]">Total modal dipilih</dt><dd className="font-mono font-semibold tabular-nums text-[var(--text)]">{formatRp(effectiveCapitalInput)}</dd></div>
              <div className="text-right"><dt className="text-[var(--text-muted)]">Porsi produk ({bepConfig.capitalSharePct}%)</dt><dd className="font-mono font-semibold tabular-nums text-[var(--primary)]">{formatRp(bepData?.effective_capital)}</dd></div>
            </dl>
            <div className="grid grid-cols-[minmax(0,1fr)_82px] items-center gap-2">
              {renderSharePresets("capitalSharePct")}
              <div className="relative">
                <input inputMode="decimal" value={bepConfig.capitalSharePct} {...zeroSelectInputProps} onChange={(e) => onChangeBepConfig({ capitalSharePct: sanitizePercentInput(e.target.value) })} aria-label="Porsi modal produk persen" className={`${NUM_INPUT_CLS} pr-6`} />
                <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 font-mono text-[10px] text-[var(--text-muted)]">%</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <div className="space-y-0.5"><span className="block text-[9.5px] text-[var(--text-muted)]">Hari/Bln</span><input inputMode="numeric" value={bepConfig.daysPerMonth} {...zeroSelectInputProps} onChange={(e) => onChangeBepConfig({ daysPerMonth: sanitizeIntInput(e.target.value) })} aria-label="Hari kerja per bulan" className={NUM_INPUT_CLS} /></div>
              <div className="space-y-0.5"><span className="block text-[9.5px] text-[var(--text-muted)]">Target/Hari</span><input inputMode="decimal" value={bepConfig.dailyTargetUnits} placeholder="mis. 3–5" {...zeroSelectInputProps} onChange={(e) => onChangeBepConfig({ dailyTargetUnits: sanitizeDecimalInput(e.target.value) })} aria-label="Target jual per hari" className={NUM_INPUT_CLS} /></div>
              <div className="space-y-0.5"><span className="block text-[9.5px] text-[var(--text-muted)]">Target Bln</span><input inputMode="decimal" value={bepConfig.targetPaybackMonths} {...zeroSelectInputProps} onChange={(e) => onChangeBepConfig({ targetPaybackMonths: sanitizeDecimalInput(e.target.value) })} aria-label="Target balik modal dalam bulan" className={NUM_INPUT_CLS} /></div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border)]/60 bg-[var(--surface-elevated)]/30 px-2 py-1.5 text-[10px] text-[var(--text)]">
              <input type="checkbox" checked={bepConfig.paybackAfterFixedBep} onChange={(e) => onChangeBepConfig({ paybackAfterFixedBep: e.target.checked })} className="accent-[var(--primary)]" />
              <span>Konservatif: hitung balik modal setelah BEP sewa bulanan</span>
            </label>

            <div className="space-y-1 rounded-lg bg-[var(--primary)]/8 p-2 text-[10.5px]">
              {bepLoading ? <p className="text-[var(--text-muted)]">Menghitung BEP server-side...</p> : bepData?.payback_units != null ? (
                <>
                  <p className="font-semibold text-[var(--text)]">
                    Perlu jual <span className="font-mono text-[var(--primary)]">{bepData.payback_units} unit</span>
                    {bepData.estimated_payback_days != null ? ` · Balik modal ${bepData.estimated_payback_days} hari (${bepData.estimated_payback_months} bln)` : " — isi Target/Hari untuk estimasi waktu"}
                  </p>
                  {bepData.required_units_per_day != null ? (
                    <p className="text-[var(--text-muted)]">Target <strong>{bepConfig.targetPaybackMonths || "0"} bulan</strong> ({daysNum} hr/bln): wajib jual <span className="font-mono font-bold text-[var(--text)]">{bepData.required_units_per_day} unit/hari</span></p>
                  ) : null}
                </>
              ) : (
                <p className="text-[var(--text-muted)]">{bepData?.payback_status === "ZERO_CAPITAL" ? "Isi modal/CapEx > Rp 0 untuk melihat estimasi waktu balik modal." : "Masukkan harga jual yang sehat untuk menghitung balik modal."}</p>
              )}
            </div>
          </div>

          <StudioBepFormulaBox
            simulation={simulation} sellingPriceUnit={explorePrice}
            monthlyFixedCost={resolvedMonthlyFixed} expenseSharePct={bepConfig.expenseSharePct}
            capitalAmount={effectiveCapitalInput} capitalSharePct={bepConfig.capitalSharePct}
            daysPerMonth={daysNum} paybackAfterFixedBep={bepConfig.paybackAfterFixedBep} bepData={bepData}
          />
        </div>
      ) : null}
    </div>
  );
}
