"use client";

import {
  CraftInspectTarget,
} from "@craftelist/ui";
import { MoneyText, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { HppSimulationDto } from "@/lib/recipes-api";
import { formatDecimalPct, isZeroDecimalString } from "../recipes/recipe-utils";

export function HppKpiGrid({ sim }: { sim: HppSimulationDto }) {
  const zeroSell = isZeroDecimalString(sim.active_selling_price_low);
  return (
    <div className="space-y-3">
      {zeroSell ? (
        <SurfaceCard className="border-[var(--info)]/35 bg-[var(--info-bg)]/45">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--info-fg)]">
            <span>
              Belum ada harga jual varian untuk resep ini (umumnya bahan setengah jadi / sub-resep). Isi Simulasi Harga Jual di kiri untuk menguji margin.
            </span>
            <StatusBadge label="Belum Ada Harga" tone="info" />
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
            <p className="text-xs font-semibold text-[var(--text-muted)]">HPP Murni / Unit (BEP Rendah)</p>
            <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.hpp_murni_unit_low_rounded} /></p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Tinggi: <MoneyText value={sim.hpp_murni_unit_high_rounded} /> · Hasil:{" "}
              <span className="font-mono tabular-nums">{sim.effective_yield_qty}</span>
            </p>
          </SurfaceCard>
        </CraftInspectTarget>

        <CraftInspectTarget id="kpi-net-profit" label="Laba Bersih">
          <SurfaceCard>
            <p className="text-xs font-semibold text-[var(--text-muted)]">Laba Bersih / Unit (Rendah)</p>
            <p
              className={`mt-1 text-2xl font-bold ${
                zeroSell
                  ? "text-[var(--text)]"
                  : sim.negative_margin_warning
                    ? "text-[var(--danger-fg)]"
                    : "text-[var(--success-fg)]"
              }`}
            >
              <MoneyText value={sim.net_profit_unit_low_rounded} />
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Margin: <span className="font-mono tabular-nums">{formatDecimalPct(sim.net_margin_pct_low)}</span> · Jual:{" "}
              <MoneyText value={sim.active_selling_price_low} />
              {sim.net_profit_unit_high ? (
                <> · High: <MoneyText value={sim.net_profit_unit_high} /></>
              ) : null}
            </p>
          </SurfaceCard>
        </CraftInspectTarget>

        <CraftInspectTarget id="kpi-take-home" label="Laba + Upah">
          <SurfaceCard>
            <p className="text-xs font-semibold text-[var(--text-muted)]">Laba + Upah Batch</p>
            <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.take_home_pay_batch_low} /></p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Per unit: <MoneyText value={sim.take_home_unit_low_rounded} />
            </p>
          </SurfaceCard>
        </CraftInspectTarget>

        <CraftInspectTarget id="kpi-rec-price" label="Harga Saran">
          <SurfaceCard>
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Harga Saran (Margin {sim.benchmark_margin_pct ?? "36"}%)
            </p>
            <p className="mt-1 text-2xl font-bold"><MoneyText value={sim.benchmark_price_unit} /></p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Saran Rendah: <MoneyText value={sim.recommended_price_low} />
            </p>
          </SurfaceCard>
        </CraftInspectTarget>
      </div>
    </div>
  );
}
