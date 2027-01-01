"use client";

import { CraftInspectTarget } from "@craftelist/ui";
import { MoneyText, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { HppSimulationDto } from "@/lib/recipes-api";
import { formatCleanDecimal } from "@/lib/number-format";
import { computeHppDeltaBadge, formatSignedPct } from "./hpp-utils";

export function HppKpiGrid({
  sim,
  isFetching = false,
}: {
  sim: HppSimulationDto;
  isFetching?: boolean;
}) {
  const zeroSell = sim.price_not_set;
  const hppDelta = computeHppDeltaBadge(sim.hpp_murni_low_unit, sim.baseline_hpp_unit_low);

  return (
    <div className="space-y-3">
      {zeroSell ? (
        <SurfaceCard className="border-[var(--info)]/35 bg-[var(--info-bg)]/45">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--info-fg)]">
            <span>
              Belum ada harga jual varian aktif untuk resep ini (umumnya sub-resep / bahan setengah jadi). Isi <strong>Simulasi Harga Jual</strong> atau geser slider untuk menguji margin.
            </span>
            <StatusBadge label="Harga Belum Diisi" tone="info" />
          </div>
        </SurfaceCard>
      ) : sim.negative_margin_warning ? (
        <SurfaceCard className="border-[var(--danger)]/40 bg-[var(--danger-bg)]/50">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[var(--danger-fg)]">
            <span>MARGIN EROSI TERDETEKSI: Harga jual aktif berada di bawah HPP Murni / Unit!</span>
            <StatusBadge label="Rugi" tone="danger" dot />
          </div>
        </SurfaceCard>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <CraftInspectTarget id="kpi-hpp-unit" label="HPP Murni">
          <SurfaceCard>
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--text-muted)]">HPP Murni / Unit (BEP Rendah)</p>
              {isFetching ? <StatusBadge label="Hitung..." tone="warning" dot /> : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-2xl font-bold"><MoneyText value={sim.hpp_murni_unit_low_rounded} /></p>
              {hppDelta ? <StatusBadge label={hppDelta.label} tone={hppDelta.tone} /> : null}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Tinggi: <MoneyText value={sim.hpp_murni_unit_high_rounded} /> · Hasil:{" "}
              <span className="font-mono tabular-nums">{formatCleanDecimal(sim.effective_yield_qty, 2)}</span>
            </p>
          </SurfaceCard>
        </CraftInspectTarget>

        <CraftInspectTarget id="kpi-net-profit" label="Laba Bersih">
          <SurfaceCard>
            <p className="text-xs font-semibold text-[var(--text-muted)]">Rentang Laba Bersih / Unit</p>
            <p
              className={`mt-1 text-2xl font-bold ${
                zeroSell
                  ? "text-[var(--text-muted)]"
                  : Number(sim.profit_unit_conservative_low) < 0
                    ? "text-[var(--danger-fg)]"
                    : "text-[var(--success-fg)]"
              }`}
            >
              {zeroSell ? (
                "—"
              ) : (
                <>
                  <MoneyText value={sim.profit_unit_conservative_low} />
                  <span className="mx-1 text-base font-normal text-[var(--text-muted)]">–</span>
                  <MoneyText value={sim.profit_unit_optimistic_high} />
                </>
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {zeroSell ? (
                "Menunggu harga jual"
              ) : (
                <>
                  Margin:{" "}
                  <span className="font-mono tabular-nums">
                    {formatSignedPct(sim.margin_pct_conservative_low)} – {formatSignedPct(sim.margin_pct_optimistic_high)}
                  </span>{" "}
                  · Jual: <MoneyText value={sim.active_selling_price_low} />
                </>
              )}
            </p>
          </SurfaceCard>
        </CraftInspectTarget>

        <CraftInspectTarget id="kpi-take-home" label="Laba + Upah">
          <SurfaceCard>
            <p className="text-xs font-semibold text-[var(--text-muted)]">Laba + Upah Batch (Rendah)</p>
            <p className="mt-1 text-2xl font-bold">
              {zeroSell ? "—" : <MoneyText value={sim.take_home_pay_batch_low} />}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {zeroSell ? "Isi harga jual untuk hitung take-home" : <>Per unit: <MoneyText value={sim.take_home_unit_low_rounded} /></>}
            </p>
          </SurfaceCard>
        </CraftInspectTarget>

        <CraftInspectTarget id="kpi-rec-price" label="Harga Saran">
          <SurfaceCard>
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Harga Saran (Margin {formatCleanDecimal(sim.benchmark_margin_pct, 1)}%)
            </p>
            <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.benchmark_price_unit} /></p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Rekomendasi: <MoneyText value={sim.recommended_price_low} /> – <MoneyText value={sim.recommended_price_high} />
            </p>
          </SurfaceCard>
        </CraftInspectTarget>
      </div>

      <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
        <SurfaceCard className="p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Berat Mentah Batch</dt>
          <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
            {formatCleanDecimal(sim.raw_weight_batch_grams, 0)} g
          </dd>
        </SurfaceCard>
        <SurfaceCard className="p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">
            Berat Matang (Susut {formatCleanDecimal(sim.bake_loss_pct_used, 1)}%)
          </dt>
          <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
            {formatCleanDecimal(sim.baked_weight_batch_grams, 0)} g
          </dd>
        </SurfaceCard>
        <SurfaceCard className="p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Neto / Unit</dt>
          <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
            {formatCleanDecimal(sim.net_weight_grams_per_unit, 1)} g
          </dd>
        </SurfaceCard>
        <SurfaceCard className="p-3">
          <dt className="text-[11px] text-[var(--text-muted)]">Biaya / 100 g</dt>
          <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
            <MoneyText value={sim.cost_per_100g_active} />
          </dd>
        </SurfaceCard>
      </dl>
    </div>
  );
}
