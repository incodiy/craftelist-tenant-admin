"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ErrorState,
  InfoTooltip,
  SkeletonBlock,
  StatusBadge,
  TrendingUp,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  getProductPlanBepDefaults,
  previewProductPlanBep,
  type BepProjectionOutputDto,
  type PlanSimulationOutputDto,
} from "@/lib/product-studio-api";
import {
  formatRp,
  NUM_INPUT_CLS,
  sanitizeDecimalInput,
  sanitizePercentInput,
  zeroSelectInputProps,
} from "./plan-helpers";
import { buildBepPreviewPayload } from "./studio-enh13-helpers";
export { buildBepPreviewPayload } from "./studio-enh13-helpers";

interface StudioBepPanelProps {
  auth: TenantAuthOptions;
  simulation: PlanSimulationOutputDto;
  explorePrice: number;
}

/**
 * Collapsible 3-layer Break-Even Point (BEP) & Payback card synced live to
 * `explorePrice`, tenant `capex_assets`, and entitlement-guarded `recurring_expenses`.
 */
export function StudioBepPanel({ auth, simulation, explorePrice }: StudioBepPanelProps) {
  const [open, setOpen] = useState(false);
  const [monthlyFixedCost, setMonthlyFixedCost] = useState("0");
  const [expenseSharePct, setExpenseSharePct] = useState("20");
  const [capitalMode, setCapitalMode] = useState<"capex" | "manual">("capex");
  const [selectedCapexIds, setSelectedCapexIds] = useState<string[]>([]);
  const [manualCapital, setManualCapital] = useState("0");
  const [capitalSharePct, setCapitalSharePct] = useState("20");
  const [dailyTargetUnits, setDailyTargetUnits] = useState("20");
  const [targetPaybackMonths, setTargetPaybackMonths] = useState("6");
  const [defaultsSeeded, setDefaultsSeeded] = useState(false);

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

  useEffect(() => {
    const def = defaultsQ.data?.data;
    if (!def || defaultsSeeded) return;
    setMonthlyFixedCost(def.recurring_available ? def.recurring_expenses_monthly : "0");
    setExpenseSharePct(def.default_expense_share_pct || "20");
    setCapitalSharePct(def.default_capital_share_pct || "20");
    if (def.capex_assets.length > 0) {
      setSelectedCapexIds(def.capex_assets.map((a) => a.id));
      setCapitalMode("capex");
    } else {
      setCapitalMode("manual");
    }
    setDefaultsSeeded(true);
  }, [defaultsQ.data, defaultsSeeded]);

  const effectiveCapitalInput = useMemo(() => {
    if (capitalMode === "manual") return manualCapital.trim() || "0";
    const assets = defaultsQ.data?.data.capex_assets ?? [];
    const total = assets
      .filter((a) => selectedCapexIds.includes(a.id))
      .reduce((acc, a) => acc + (Number(a.acquisition_cost) || 0), 0);
    return String(Math.round(total));
  }, [capitalMode, manualCapital, defaultsQ.data, selectedCapexIds]);

  const payload = useMemo(
    () =>
      buildBepPreviewPayload({
        simulation,
        sellingPriceUnit: explorePrice,
        monthlyFixedCost,
        expenseSharePct,
        capitalAmount: effectiveCapitalInput,
        capitalSharePct,
        dailyTargetUnits,
        targetPaybackMonths,
      }),
    [
      simulation,
      explorePrice,
      monthlyFixedCost,
      expenseSharePct,
      effectiveCapitalInput,
      capitalSharePct,
      dailyTargetUnits,
      targetPaybackMonths,
    ],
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
        .then((res) => {
          if (ctrl.signal.aborted) return;
          setBepData(res.data);
          setBepLoading(false);
        })
        .catch((err) => {
          if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
          setBepError(err instanceof Error ? err : new Error("Gagal menghitung proyeksi BEP."));
          setBepLoading(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [auth, payload, retryTick]);

  const defaults = defaultsQ.data?.data;
  const toggleCapex = (id: string) =>
    setSelectedCapexIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const nonPositive =
    bepData?.monthly_ops_status === "NON_POSITIVE_MARGIN" ||
    bepData?.payback_status === "NON_POSITIVE_MARGIN";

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
          {bepData?.bep_batch_units !== undefined && bepData?.bep_batch_units !== null ? (
            <StatusBadge label={`Batch ${bepData.bep_batch_units} unit`} tone="info" />
          ) : null}
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          )}
        </span>
      </button>

      {open ? (
        <div className="space-y-3 border-t border-[var(--border)]/70 p-3 text-[11px]">
          {defaultsQ.isLoading ? <SkeletonBlock className="h-16 w-full rounded-xl" /> : null}
          {defaultsQ.isError ? (
            <ErrorState message={defaultsQ.error.message} onRetry={() => void defaultsQ.refetch()} />
          ) : null}
          {bepError ? (
            <ErrorState message={bepError.message} onRetry={() => setRetryTick((t) => t + 1)} />
          ) : null}

          {nonPositive ? (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/45 bg-[var(--danger-bg)]/55 p-2.5 text-[var(--danger-fg)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <p>
                <strong>Tidak akan balik modal pada harga ini.</strong> Naikkan harga jual di atas HPP High ({formatRp(simulation.active_hpp_unit_high)}).
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-[var(--border)]/80 bg-[var(--surface)] p-2">
              <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                <span>1. BEP / Batch</span>
                <InfoTooltip
                  align="left"
                  title="Titik Impas 1 Batch"
                  content={<p className="text-[11px]">ceil(HPP Batch High ÷ Harga Jual) = unit minimal agar modal 1× produksi kembali.</p>}
                />
              </div>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[var(--text)]">
                {bepData?.bep_batch_units != null ? `${bepData.bep_batch_units} unit` : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border)]/80 bg-[var(--surface)] p-2">
              <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                <span>2. BEP Ops / Bln</span>
                <InfoTooltip
                  align="right"
                  title="Anti Double-Counting"
                  content={<p className="text-[11px]">Memakai Margin Kontribusi (Harga − Biaya Variabel Bahan+Kemasan), bukan HPP Full.</p>}
                />
              </div>
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[var(--text)]">
                {bepData?.bep_monthly_units != null ? `${bepData.bep_monthly_units} unit/bln` : "—"}
              </p>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--border)]/70 bg-[var(--surface)] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text)]">Beban Tetap Bulanan</span>
              <span className="text-[10px] text-[var(--text-muted)]">
                {defaults?.recurring_available ? "Live DB (Finance FULL)" : "Input Manual"}
              </span>
            </div>
            {defaults && !defaults.recurring_available && defaults.recurring_unavailable_reason ? (
              <p className="text-[10px] leading-snug text-[var(--warning-fg)]">
                {defaults.recurring_unavailable_reason}
              </p>
            ) : null}
            <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2">
              <input
                inputMode="decimal"
                value={monthlyFixedCost}
                {...zeroSelectInputProps}
                onChange={(e) => setMonthlyFixedCost(sanitizeDecimalInput(e.target.value))}
                aria-label="Biaya tetap bulanan"
                className={NUM_INPUT_CLS}
              />
              <div className="relative">
                <input
                  inputMode="decimal"
                  value={expenseSharePct}
                  {...zeroSelectInputProps}
                  onChange={(e) => setExpenseSharePct(sanitizePercentInput(e.target.value))}
                  aria-label="Porsi beban produk persen"
                  className={`${NUM_INPUT_CLS} pr-6`}
                />
                <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 font-mono text-[10px] text-[var(--text-muted)]">%</span>
              </div>
            </div>
            <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
              Beban produk ini: {formatRp(bepData?.allocated_monthly_fixed_cost)} · Margin kontribusi: {formatRp(bepData?.contribution_margin_unit)}/unit
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--border)]/70 bg-[var(--surface)] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text)]">3. Modal / CapEx Payback</span>
              <div className="flex gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => setCapitalMode("capex")}
                  className={`rounded px-1.5 py-0.5 font-semibold ${capitalMode === "capex" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "border border-[var(--border)] text-[var(--text-muted)]"}`}
                >
                  Aset DB
                </button>
                <button
                  type="button"
                  onClick={() => setCapitalMode("manual")}
                  className={`rounded px-1.5 py-0.5 font-semibold ${capitalMode === "manual" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "border border-[var(--border)] text-[var(--text-muted)]"}`}
                >
                  Manual
                </button>
              </div>
            </div>

            {capitalMode === "capex" ? (
              defaults && defaults.capex_assets.length > 0 ? (
                <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                  {defaults.capex_assets.map((asset) => (
                    <label key={asset.id} className="flex cursor-pointer items-center justify-between gap-2 text-[10.5px]">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedCapexIds.includes(asset.id)}
                          onChange={() => toggleCapex(asset.id)}
                          className="accent-[var(--primary)]"
                        />
                        <span className="truncate text-[var(--text)]">{asset.name}</span>
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-[var(--text-muted)]">
                        {formatRp(asset.acquisition_cost)}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-[var(--text-muted)]">Belum ada aset CapEx di DB — gunakan mode Manual.</p>
              )
            ) : (
              <input
                inputMode="decimal"
                value={manualCapital}
                {...zeroSelectInputProps}
                onChange={(e) => setManualCapital(sanitizeDecimalInput(e.target.value))}
                placeholder="Modal launching produk baru (Rp)"
                aria-label="Modal launching produk baru"
                className={NUM_INPUT_CLS}
              />
            )}

            <div className="grid grid-cols-[minmax(0,1fr)_88px] items-center gap-2 text-[10px]">
              <span className="font-mono text-[var(--text-muted)] tabular-nums">
                Total: {formatRp(effectiveCapitalInput)} → Porsi: {formatRp(bepData?.effective_capital)}
              </span>
              <div className="relative">
                <input
                  inputMode="decimal"
                  value={capitalSharePct}
                  {...zeroSelectInputProps}
                  onChange={(e) => setCapitalSharePct(sanitizePercentInput(e.target.value))}
                  aria-label="Porsi modal produk persen"
                  className={`${NUM_INPUT_CLS} pr-6`}
                />
                <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 font-mono text-[10px] text-[var(--text-muted)]">%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Target Jual / Hari</span>
                <input
                  inputMode="decimal"
                  value={dailyTargetUnits}
                  {...zeroSelectInputProps}
                  onChange={(e) => setDailyTargetUnits(sanitizeDecimalInput(e.target.value))}
                  aria-label="Target jual per hari"
                  className={NUM_INPUT_CLS}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Target Balik Modal (Bln)</span>
                <input
                  inputMode="decimal"
                  value={targetPaybackMonths}
                  {...zeroSelectInputProps}
                  onChange={(e) => setTargetPaybackMonths(sanitizeDecimalInput(e.target.value))}
                  aria-label="Target balik modal dalam bulan"
                  className={NUM_INPUT_CLS}
                />
              </div>
            </div>

            <div className="space-y-1 rounded-lg bg-[var(--primary)]/8 p-2 text-[10.5px]">
              {bepLoading ? (
                <p className="text-[var(--text-muted)]">Menghitung BEP server-side...</p>
              ) : bepData?.payback_units != null ? (
                <>
                  <p className="font-semibold text-[var(--text)]">
                    Perlu jual <span className="font-mono text-[var(--primary)]">{bepData.payback_units} unit</span>{" "}
                    {bepData.estimated_payback_days != null
                      ? `· Balik modal ${bepData.estimated_payback_days} hari (${bepData.estimated_payback_months} bln)`
                      : ""}
                  </p>
                  {bepData.required_units_per_day != null ? (
                    <p className="text-[var(--text-muted)]">
                      Untuk balik modal <strong>{targetPaybackMonths || "0"} bulan</strong>: wajib jual{" "}
                      <span className="font-mono font-bold text-[var(--text)]">{bepData.required_units_per_day} unit/hari</span>
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-[var(--text-muted)]">
                  {bepData?.payback_status === "ZERO_CAPITAL"
                    ? "Isi modal/CapEx > Rp 0 untuk melihat estimasi waktu balik modal."
                    : "Masukkan harga jual yang sehat untuk menghitung balik modal."}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
