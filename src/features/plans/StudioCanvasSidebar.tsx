"use client";

import { useEffect, useState } from "react";
import { CraftInspectTarget } from "@craftelist/ui";
import {
  ActionButton,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ErrorState,
  Info,
  Package,
  PriceRangeBar,
  SkeletonBlock,
  SlidersHorizontal,
  Sparkles,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { PlanSimulationOutputDto } from "@/lib/product-studio-api";
import {
  computeDeltaBadge,
  formatMinutesLabel,
  formatPct,
  formatRp,
  FULFILLMENT_LABELS,
} from "./plan-helpers";
import { StudioCostChart } from "./StudioCostChart";

interface StudioCanvasSidebarProps {
  planName: string;
  planCode: string;
  categoryLabel: string;
  unitLabel: string;
  fulfillmentMode: string;
  estPrepMinutes: string;
  simulation?: PlanSimulationOutputDto | null;
  prevHppUnitLow: number | null;
  isLoading: boolean;
  error?: Error | null;
  hasLines: boolean;
  disabled?: boolean;
  onRetry: () => void;
  onGoToTab: (tab: "target" | "lines" | "overhead") => void;
  onApplySuggestedPrice: (price: number) => void;
}

/**
 * Interactive Visual Product Studio Canvas (sticky right panel).
 * Shows live product preview card, HPP delta flash, Recharts stacked cost composition,
 * interactive price-explorer slider, best/worst-case drivers, and honest validity warnings.
 */
export function StudioCanvasSidebar({
  planName,
  planCode,
  categoryLabel,
  unitLabel,
  fulfillmentMode,
  estPrepMinutes,
  simulation,
  prevHppUnitLow,
  isLoading,
  error,
  hasLines,
  disabled = false,
  onRetry,
  onGoToTab,
  onApplySuggestedPrice,
}: StudioCanvasSidebarProps) {
  const activeHppLow = Number(simulation?.active_hpp_unit_low ?? 0);
  const activeHppHigh = Number(simulation?.active_hpp_unit_high ?? 0);
  const benchPrice = Math.round(Number(simulation?.benchmark_price_unit ?? 0));
  const currentSellLo = Number(simulation?.selling_price_low ?? 0);

  const [explorePrice, setExplorePrice] = useState<number>(0);
  const hasSimulation = Boolean(hasLines && simulation);
  const [guideOpen, setGuideOpen] = useState<boolean>(!hasSimulation);

  useEffect(() => {
    // Auto-collapse once HPP Aktif per Unit renders; reopen if simulation clears.
    setGuideOpen(!hasSimulation);
  }, [hasSimulation]);

  useEffect(() => {
    if (!simulation) return;
    if (currentSellLo > 0) setExplorePrice(Math.round(currentSellLo));
    else if (benchPrice > 0) setExplorePrice(benchPrice);
    else setExplorePrice(Math.round(activeHppLow * 1.4));
  }, [simulation?.sku_code, benchPrice, currentSellLo, activeHppLow, Boolean(simulation)]);

  const guideCard = (
    <SurfaceCard className="p-0 overflow-hidden border-[var(--primary)]/25 bg-[var(--primary)]/5">
      <button
        type="button"
        onClick={() => setGuideOpen((v) => !v)}
        aria-expanded={guideOpen}
        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition hover:bg-[var(--primary)]/8"
      >
        <span className="flex min-w-0 items-center gap-2 text-xs font-bold text-[var(--text)]">
          <Info className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
          <span className="truncate">Panduan Cepat Product Studio</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-semibold text-[var(--primary)]">
          {guideOpen ? "Tutup" : "Lihat"}
          {guideOpen ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>
      {guideOpen ? (
        <div className="space-y-2 border-t border-[var(--primary)]/15 px-4 py-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
          <p>
            <strong className="text-[var(--text)]">1. Identitas &amp; Kode:</strong> Ketik nama produk — kode unik otomatis dibuat dan dicek ke katalog.
          </p>
          <p>
            <strong className="text-[var(--text)]">2. Komposisi Bahan:</strong> Tambah bahan, klik <strong>Harga</strong> untuk bandingkan pemasok &amp; substitusi.
          </p>
          <p>
            <strong className="text-[var(--text)]">3. Live Canvas:</strong> Geser slider harga untuk langsung melihat laba/unit, margin %, dan komposisi biaya.
          </p>
        </div>
      ) : null}
    </SurfaceCard>
  );

  const delta = simulation ? computeDeltaBadge(activeHppLow, prevHppUnitLow) : null;
  const priceStatusTone = !simulation
    ? "neutral"
    : simulation.price_not_set
      ? "info"
      : simulation.is_margin_erosion
        ? "danger"
        : "success";
  const priceStatusLabel = !simulation
    ? "Menunggu Bahan"
    : simulation.price_not_set
      ? "Harga Belum Diisi"
      : simulation.is_margin_erosion
        ? "Di Bawah HPP"
        : "Margin Sehat";

  const previewCard = (
    <SurfaceCard className="overflow-hidden p-0">
      <div className="relative bg-gradient-to-br from-[var(--primary)]/20 via-[var(--primary)]/8 to-transparent p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--primary)]/30 bg-[var(--surface)] text-[var(--primary)] shadow-sm">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--text)]">
                {planName.trim() || "Nama Produk Baru"}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {categoryLabel || "Kategori belum dipilih"}
                {unitLabel ? ` · /${unitLabel}` : ""}
              </p>
            </div>
          </div>
          <StatusBadge label={priceStatusLabel} tone={priceStatusTone} dot />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="rounded-lg border border-[var(--border)] bg-[var(--surface)]/80 px-2 py-0.5 font-mono font-semibold text-[var(--text)]">
            {planCode.trim() || "Kode belum diatur"}
          </span>
          <span className="rounded-lg bg-[var(--surface)]/75 px-2 py-0.5 font-medium text-[var(--text-muted)]">
            {FULFILLMENT_LABELS[fulfillmentMode] ?? fulfillmentMode}
          </span>
          <span className="rounded-lg bg-[var(--surface)]/75 px-2 py-0.5 font-medium text-[var(--text-muted)]">
            {formatMinutesLabel(estPrepMinutes)}
          </span>
        </div>
        <p className="mt-2 text-[10px] text-[var(--text-muted)]">
          Pratinjau kartu katalog (foto produk dapat diunggah saat klik Luncurkan ke Katalog).
        </p>
      </div>
    </SurfaceCard>
  );

  if (!hasLines) {
    return (
      <div className="space-y-3">
        {previewCard}
        {guideCard}
        <SurfaceCard className="space-y-3 p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
              Studio Canvas Siap Digunakan
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Begitu Anda menambahkan 1 bahan pada tab <strong>Komposisi &amp; Harga</strong>, kanvas ini langsung menampilkan:
          </p>
          <ul className="space-y-1.5 text-xs text-[var(--text)]">
            <li>• Grafik proporsi <strong>Bahan, Kemasan, Tenaga Kerja, Ops &amp; Risiko</strong></li>
            <li>• Indikator selisih harga otomatis (<strong>↑ / ↓ Rp</strong>) setiap input berubah</li>
            <li>• Slider interaktif untuk menguji harga jual &amp; titik impas (BEP)</li>
            <li>• Peta perbandingan <strong>Terbaik vs Aktif vs Terburuk</strong> antar supplier</li>
          </ul>
          <ActionButton
            type="button"
            onClick={() => onGoToTab("lines")}
            className="min-h-10 w-full justify-center"
          >
            Mulai Tambah Bahan →
          </ActionButton>
        </SurfaceCard>
      </div>
    );
  }

  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (isLoading && !simulation) return <SkeletonBlock className="h-[520px] w-full rounded-2xl" />;
  if (!simulation) return null;

  const sliderMin = Math.max(1000, Math.floor((activeHppLow * 0.7) / 500) * 500);
  const sliderMax = Math.max(
    sliderMin + 10000,
    Math.ceil((Math.max(activeHppHigh * 2.6, currentSellLo * 1.4, benchPrice * 1.4, 20000)) / 1000) * 1000,
  );
  const exploreProfitLo = explorePrice - activeHppHigh;
  const exploreMarginLo = explorePrice > 0 ? (exploreProfitLo / explorePrice) * 100 : 0;
  const topDrivers = simulation.cost_drivers.slice(0, 3);
  const warnings = [...simulation.missing_cost_warnings, ...simulation.skipped_candidate_warnings];

  return (
    <div className="space-y-3">
      {previewCard}
      {guideCard}

      {simulation.is_margin_erosion ? (
        <SurfaceCard className="border-[var(--danger)]/45 bg-[var(--danger-bg)]/60 p-3 text-xs text-[var(--danger-fg)]">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Harga Jual di Bawah HPP Aktif!</span>
          </div>
          <p className="mt-1 opacity-90">
            Naikkan harga jual minimal di atas {formatRp(activeHppLow)} atau tekan tombol Harga Saran.
          </p>
        </SurfaceCard>
      ) : null}

      <SurfaceCard className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              HPP Aktif per Unit
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xl font-bold tabular-nums text-[var(--text)]">
                {formatRp(activeHppLow)}
              </span>
              {delta ? (
                <StatusBadge label={delta.label} tone={delta.tone} />
              ) : null}
            </div>
            {Math.abs(activeHppHigh - activeHppLow) >= 1 ? (
              <p className="font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums">
                Batas atas overhead: {formatRp(activeHppHigh)} / unit
              </p>
            ) : null}
          </div>
          <StatusBadge
            label={isLoading ? "Hitung..." : "Live DB"}
            tone={isLoading ? "warning" : "success"}
            dot
          />
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Komposisi Biaya per Batch
          </p>
          <StudioCostChart simulation={simulation} />
        </div>

        <div className="space-y-2.5 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary)]/6 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
              Eksplorasi Harga Jual
            </span>
            <span className="font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
              {formatRp(explorePrice)}
            </span>
          </div>
          <input
            type="range"
            min={sliderMin}
            max={sliderMax}
            step={500}
            value={Math.max(sliderMin, Math.min(sliderMax, explorePrice))}
            aria-label="Geser simulasi harga jual per unit"
            onChange={(e) => setExplorePrice(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-[var(--primary)]"
          />
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[var(--text-muted)]">Estimasi laba / unit</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                exploreProfitLo < 0 ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"
              }`}
            >
              {formatRp(exploreProfitLo)} ({formatPct(exploreMarginLo)})
            </span>
          </div>
          {!disabled ? (
            <div className="flex flex-wrap gap-2">
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => onApplySuggestedPrice(explorePrice)}
                className="min-h-8 flex-1 justify-center px-2.5 text-[11px]"
              >
                Terapkan Harga Ini
              </ActionButton>
              {benchPrice > 0 ? (
                <ActionButton
                  type="button"
                  onClick={() => onApplySuggestedPrice(benchPrice)}
                  className="min-h-8 flex-1 justify-center px-2.5 text-[11px]"
                >
                  Pakai Saran {formatRp(benchPrice)}
                </ActionButton>
              ) : null}
            </div>
          ) : null}
        </div>

        <CraftInspectTarget id="cockpit-profit" label="Profit Aktif">
          <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[var(--text-muted)]">Laba Aktif / Unit</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  simulation.price_not_set
                    ? "text-[var(--text-muted)]"
                    : Number(simulation.net_profit_unit_low) < 0
                      ? "text-[var(--danger-fg)]"
                      : "text-[var(--success-fg)]"
                }`}
              >
                {simulation.price_not_set
                  ? "— (isi harga jual)"
                  : `${formatRp(simulation.net_profit_unit_low)} – ${formatRp(simulation.net_profit_unit_high)}`}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[var(--text-muted)]">Margin Aktif</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                {simulation.price_not_set
                  ? "—"
                  : `${formatPct(simulation.net_margin_pct_low)} – ${formatPct(simulation.net_margin_pct_high)}`}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--border)]/60 pt-1.5">
              <span className="text-[var(--text-muted)]">Take-Home / Batch</span>
              <span className="font-mono font-bold tabular-nums text-[var(--primary)]">
                {simulation.price_not_set ? "—" : formatRp(simulation.take_home_batch_low)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[var(--text-muted)]">
                Harga Saran ({formatPct(simulation.benchmark_margin_pct)})
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                {formatRp(simulation.benchmark_price_unit)}
              </span>
            </div>
          </div>
        </CraftInspectTarget>

        <CraftInspectTarget id="cockpit-hpp" label="Sensitivitas Bahan">
          <div className="space-y-2">
            <PriceRangeBar
              bestHpp={Number(simulation.best_case_hpp_unit_low)}
              activeHpp={activeHppLow}
              worstHpp={Number(simulation.worst_case_hpp_unit_high)}
              sellingPriceLow={Number(simulation.selling_price_low)}
              sellingPriceHigh={Number(simulation.selling_price_high)}
            />
            {simulation.best_case_reasons.length > 0 ? (
              <div className="rounded-lg bg-[var(--success-bg)]/45 p-2 text-[10px] text-[var(--success-fg)]">
                <p className="font-bold">Pemicu HPP Terbaik:</p>
                <p className="opacity-90">{simulation.best_case_reasons[0]}</p>
              </div>
            ) : null}
            {simulation.worst_case_reasons.length > 0 ? (
              <div className="rounded-lg bg-[var(--warning-bg)]/45 p-2 text-[10px] text-[var(--warning-fg)]">
                <p className="font-bold">Pemicu HPP Terburuk (risiko substitusi/harga):</p>
                <p className="opacity-90">{simulation.worst_case_reasons[0]}</p>
              </div>
            ) : null}
          </div>
        </CraftInspectTarget>

        <CraftInspectTarget id="cockpit-weight" label="Berat & Susut">
          <dl className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Berat Mentah</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {Number(simulation.raw_weight_batch_grams).toFixed(0)} g
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Berat Matang</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {Number(simulation.baked_weight_batch_grams).toFixed(0)} g
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Neto / Unit</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {Number(simulation.net_weight_grams_per_unit).toFixed(1)} g
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)]/70 p-2">
              <dt className="text-[var(--text-muted)]">Biaya / 100 g</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                {formatRp(simulation.cost_per_100g_active)}
              </dd>
            </div>
          </dl>
        </CraftInspectTarget>

        {topDrivers.length > 0 ? (
          <div className="space-y-1.5 border-t border-[var(--border)]/70 pt-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Top 3 Penggerak Biaya
            </p>
            <ul className="space-y-1 text-xs">
              {topDrivers.map((d) => (
                <li key={d.item_code} className="flex items-center justify-between gap-2">
                  <span className="truncate text-[var(--text)]">
                    {d.item_name}{" "}
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      ({formatPct(d.share_pct)})
                    </span>
                  </span>
                  <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--text)]">
                    {formatRp(d.batch_cost)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {warnings.length > 0 ? (
          <div className="space-y-1 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/45 p-3 text-[11px] text-[var(--warning-fg)]">
            <p className="font-bold">Catatan Validitas Data</p>
            <ul className="list-disc space-y-0.5 pl-4">
              {warnings.slice(0, 5).map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </SurfaceCard>
    </div>
  );
}
