"use client";

import { useEffect, useState } from "react";
import {
  InfoTooltip,
  MoneyText,
  PriceRangeBar,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { TenantAuthOptions } from "@/lib/api-client";
import { formatCleanDecimal } from "@/lib/number-format";
import type { HppSimulationDto } from "@/lib/recipes-api";
import { StudioBepPanel } from "../plans/StudioBepPanel";
import { defaultBepConfigState, type BepConfigFormState } from "../plans/studio-enh14-helpers";
import { resolveInitialExplorePrice, StudioPriceExplorer } from "../plans/StudioPriceExplorer";
import {
  formatSignedPct,
  toBepSimInput,
  toPriceExplorerSimInput,
} from "./hpp-utils";

interface HppAnalysisCardsProps {
  auth: TenantAuthOptions;
  sim: HppSimulationDto;
  canReadBep: boolean;
  avgOrderQty: string;
  onChangeAvgOrderQty: (val: string) => void;
  onApplySellingPrice: (price: number) => void;
}

const CHANNEL_STATUS_NOTE: Record<string, string> = {
  NO_ACTIVE_CHANNELS: "Belum ada kanal pembayaran aktif (Atur di Pengaturan Pembayaran).",
  PRICE_NOT_SET: "Isi harga jual untuk menghitung simulasi fee kanal bayar.",
  USING_BENCHMARK: "Memakai Harga Saran Benchmark karena harga jual belum diisi.",
};

export function HppAnalysisCards({
  auth,
  sim,
  canReadBep,
  avgOrderQty,
  onChangeAvgOrderQty,
  onApplySellingPrice,
}: HppAnalysisCardsProps) {
  const explorerInput = toPriceExplorerSimInput(sim);
  const initialMeta = resolveInitialExplorePrice(explorerInput);
  const [explorePrice, setExplorePrice] = useState<number>(initialMeta.price);
  const [bepConfig, setBepConfig] = useState<BepConfigFormState>(defaultBepConfigState);

  useEffect(() => {
    setExplorePrice(resolveInitialExplorePrice(toPriceExplorerSimInput(sim)).price);
  }, [sim.sku_code, initialMeta.price]);

  const topDrivers = sim.cost_drivers.slice(0, 3);
  const warnings = [...sim.missing_cost_warnings, ...sim.skipped_candidate_warnings];
  const baseHppLo = Number(sim.baseline_hpp_unit_low);
  const curHppLo = Number(sim.hpp_murni_low_unit);
  const deltaHpp = Math.round(curHppLo - baseHppLo);
  const hasBaselineDiff = Math.abs(deltaHpp) >= 1 || Math.round(Number(sim.profit_unit_conservative_low) - Number(sim.baseline_profit_unit_conservative)) !== 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <SurfaceCard className="space-y-3">
          <StudioPriceExplorer
            simulation={explorerInput}
            explorePrice={explorePrice}
            initialMeta={initialMeta}
            applyLabel="Terapkan ke Simulasi"
            onChangeExplorePrice={setExplorePrice}
            onApplySuggestedPrice={onApplySellingPrice}
          />
          {canReadBep ? (
            <StudioBepPanel
              auth={auth}
              simulation={toBepSimInput(sim)}
              explorePrice={explorePrice}
              bepConfig={bepConfig}
              onChangeBepConfig={(patch) => setBepConfig((prev) => ({ ...prev, ...patch }))}
            />
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-[11px] text-[var(--text-muted)]">
              <strong className="text-[var(--text)]">Proyeksi Balik Modal (BEP):</strong> Khusus peran{" "}
              <span className="font-semibold">OWNER</span> karena membaca aset CapEx &amp; beban rutin keuangan.
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-[var(--text)]">Sensitivitas Supplier &amp; Penggerak Biaya</h2>
              <InfoTooltip content="Membandingkan HPP Terbaik (quote/substitusi termurah), Aktif, dan Terburuk (quote/PO tertinggi 180 hari)." />
            </div>
            <StatusBadge
              label={hasBaselineDiff ? "Berbeda dari DB" : "Sesuai DB"}
              tone={hasBaselineDiff ? "warning" : "success"}
              dot
            />
          </div>

          <PriceRangeBar
            bestHpp={Number(sim.best_case_hpp_unit_low)}
            activeHpp={curHppLo}
            worstHpp={Number(sim.worst_case_hpp_unit_high)}
            sellingPriceLow={Number(sim.active_selling_price_low)}
            sellingPriceHigh={Number(sim.active_selling_price_low)}
          />

          <div className="grid gap-2 sm:grid-cols-2">
            {sim.best_case_reasons.length > 0 ? (
              <div className="rounded-lg bg-[var(--success-bg)]/45 p-2.5 text-[11px] text-[var(--success-fg)]">
                <p className="font-bold">Pemicu HPP Terbaik</p>
                <p className="mt-0.5 opacity-90">{sim.best_case_reasons[0]}</p>
              </div>
            ) : null}
            {sim.worst_case_reasons.length > 0 ? (
              <div className="rounded-lg bg-[var(--warning-bg)]/45 p-2.5 text-[11px] text-[var(--warning-fg)]">
                <p className="font-bold">Risiko HPP Terburuk</p>
                <p className="mt-0.5 opacity-90">{sim.worst_case_reasons[0]}</p>
              </div>
            ) : null}
          </div>

          {topDrivers.length > 0 ? (
            <div className="space-y-1.5 border-t border-[var(--border)]/70 pt-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">Top 3 Penggerak Biaya</p>
              <ul className="space-y-1 text-xs">
                {topDrivers.map((d) => (
                  <li key={d.item_code} className="flex items-center justify-between gap-2">
                    <span className="truncate text-[var(--text)]">
                      {d.item_name}{" "}
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        ({formatCleanDecimal(d.share_pct, 1)}%)
                      </span>
                    </span>
                    <span className="shrink-0 font-mono font-semibold tabular-nums">
                      <MoneyText value={d.batch_cost} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </SurfaceCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SurfaceCard className="space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--text)]">Perbandingan Sebelum (DB) vs Sesudah (Simulasi)</h2>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">Metrik</span>
            <span className="text-right text-[11px] font-semibold text-[var(--text-muted)]">Baseline DB</span>
            <span className="text-right text-[11px] font-semibold text-[var(--primary)]">Simulasi Aktif</span>

            <span className="text-[var(--text-muted)]">HPP Rendah / Unit</span>
            <span className="text-right font-mono tabular-nums"><MoneyText value={sim.baseline_hpp_unit_low} /></span>
            <span className="text-right font-mono font-bold tabular-nums"><MoneyText value={sim.hpp_murni_low_unit} /></span>

            <span className="text-[var(--text-muted)]">HPP Tinggi / Unit</span>
            <span className="text-right font-mono tabular-nums"><MoneyText value={sim.baseline_hpp_unit_high} /></span>
            <span className="text-right font-mono font-bold tabular-nums"><MoneyText value={sim.hpp_murni_high_unit} /></span>

            <span className="text-[var(--text-muted)]">Laba Konservatif</span>
            <span className="text-right font-mono tabular-nums">
              <MoneyText value={sim.baseline_profit_unit_conservative} />
            </span>
            <span className="text-right font-mono font-bold tabular-nums">
              {sim.price_not_set ? "—" : <MoneyText value={sim.profit_unit_conservative_low} />}
            </span>

            <span className="text-[var(--text-muted)]">Margin Konservatif</span>
            <span className="text-right font-mono tabular-nums">
              {formatSignedPct(sim.baseline_margin_pct_conservative)}
            </span>
            <span className="text-right font-mono font-bold tabular-nums">
              {sim.price_not_set ? "—" : formatSignedPct(sim.margin_pct_conservative_low)}
            </span>
          </div>
        </SurfaceCard>

        <SurfaceCard className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--text)]">Simulasi Fee Kanal Pembayaran</h2>
            <div className="flex items-center gap-1.5 text-[11px]">
              <label htmlFor="sim-avg-qty" className="text-[var(--text-muted)]">Qty/Order</label>
              <FormattedNumberInput
                id="sim-avg-qty"
                value={avgOrderQty}
                allowDecimal={false}
                onValueChange={onChangeAvgOrderQty}
                className="min-h-8 w-16 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-center font-mono text-xs tabular-nums"
              />
            </div>
          </div>

          {CHANNEL_STATUS_NOTE[sim.channel_preview_status] ? (
            <p className="text-xs text-[var(--text-muted)]">
              {CHANNEL_STATUS_NOTE[sim.channel_preview_status]}
            </p>
          ) : null}

          {sim.channel_previews.length > 0 ? (
            <ul className="divide-y divide-[var(--border)]/60 text-xs">
              {sim.channel_previews.map((ch) => (
                <li key={`${ch.provider}-${ch.channel_code}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-semibold text-[var(--text)]">{ch.label}</p>
                    <p className="text-[10.5px] text-[var(--text-muted)]">
                      {ch.provider} · Beban {ch.bearer === "MERCHANT" ? "Merchant" : ch.bearer === "SPLIT" ? "Split" : "Pelanggan"} · Fee <MoneyText value={ch.fee_per_unit_merchant} />/unit
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold tabular-nums text-[var(--text)]">
                      <MoneyText value={ch.net_profit_unit_low_after_fee} />
                    </p>
                    <p className="font-mono text-[10.5px] tabular-nums text-[var(--text-muted)]">
                      {formatSignedPct(ch.net_margin_pct_low_after_fee)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </SurfaceCard>
      </div>

      {warnings.length > 0 ? (
        <SurfaceCard className="border-[var(--warning)]/40 bg-[var(--warning-bg)]/40 p-3 text-xs text-[var(--warning-fg)]">
          <p className="font-bold">Catatan Validitas Data</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {warnings.slice(0, 6).map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </SurfaceCard>
      ) : null}
    </div>
  );
}
