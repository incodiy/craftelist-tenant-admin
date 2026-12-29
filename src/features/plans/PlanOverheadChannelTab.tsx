"use client";

import Link from "next/link";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  EmptyState,
  ExternalLink,
  RotateCcw,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { PlanSimulationOutputDto } from "@/lib/product-studio-api";
import {
  formatPct,
  formatRp,
  NUM_INPUT_CLS,
  sanitizeDecimalInput,
  sanitizePercentInput,
  STUDIO_FIELD_GUIDES,
  zeroSelectInputProps,
  type PlanScenarioFormState,
} from "./plan-helpers";
import { StudioFieldLabel } from "./StudioFieldLabel";

interface PlanOverheadChannelTabProps {
  scenario: PlanScenarioFormState;
  simulation?: PlanSimulationOutputDto | null;
  disabled?: boolean;
  onScenarioChange: (patch: Partial<PlanScenarioFormState>) => void;
  onApplySuggestedPrice: (price: number) => void;
}

export function PlanOverheadChannelTab({
  scenario,
  simulation,
  disabled = false,
  onScenarioChange,
  onApplySuggestedPrice,
}: PlanOverheadChannelTabProps) {
  const baseMaterial = Number(simulation?.direct_cogs_batch ?? 0);
  const effYield = Math.max(Number(simulation?.effective_yield_qty ?? 1), 1);
  const bench = Math.round(Number(simulation?.benchmark_price_unit ?? 0));

  const pctToRpHint = (pctRaw: string, isProfitHint = false, isMarginBench = false) => {
    if (!simulation || baseMaterial <= 0) return "Tambah bahan untuk lihat Rp";
    if (isMarginBench) {
      return `Harga saran: ${formatRp(simulation.benchmark_price_unit)}`;
    }
    if (isProfitHint) {
      const p = (Number(simulation.active_hpp_unit_low) || 0) * ((Number(pctRaw) || 0) / 100);
      return `Markup ~${formatRp(p)}/unit`;
    }
    const batchRp = baseMaterial * ((Number(pctRaw) || 0) / 100);
    return `= ${formatRp(batchRp)}/batch (${formatRp(batchRp / effYield)}/unit)`;
  };

  const fields: Array<{
    key: keyof PlanScenarioFormState;
    label: string;
    guide: { title: string; body: string };
    placeholder?: string;
    hint: string;
  }> = [
    { key: "labor_low_pct", label: "Tenaga Kerja Rendah (%)", guide: STUDIO_FIELD_GUIDES.labor, hint: pctToRpHint(scenario.labor_low_pct) },
    { key: "labor_high_pct", label: "Tenaga Kerja Tinggi (%)", guide: STUDIO_FIELD_GUIDES.labor, hint: pctToRpHint(scenario.labor_high_pct) },
    { key: "ops_low_pct", label: "Operasional Rendah (%)", guide: STUDIO_FIELD_GUIDES.ops, hint: pctToRpHint(scenario.ops_low_pct) },
    { key: "ops_high_pct", label: "Operasional Tinggi (%)", guide: STUDIO_FIELD_GUIDES.ops, hint: pctToRpHint(scenario.ops_high_pct) },
    { key: "risk_pct", label: "Cadangan Risiko (%)", guide: STUDIO_FIELD_GUIDES.risk, hint: pctToRpHint(scenario.risk_pct) },
    { key: "profit_low_pct", label: "Target Profit Rendah (%)", guide: STUDIO_FIELD_GUIDES.profitTarget, hint: pctToRpHint(scenario.profit_low_pct, true) },
    { key: "profit_high_pct", label: "Target Profit Tinggi (%)", guide: STUDIO_FIELD_GUIDES.profitTarget, hint: pctToRpHint(scenario.profit_high_pct, true) },
    {
      key: "benchmark_margin_pct",
      label: "Margin Benchmark (%)",
      guide: STUDIO_FIELD_GUIDES.benchmarkMargin,
      placeholder: "Ikut Profil Tenant",
      hint: pctToRpHint(scenario.benchmark_margin_pct, false, true),
    },
  ];

  const totalOhLow =
    (Number(scenario.labor_low_pct) || 0) +
    (Number(scenario.ops_low_pct) || 0) +
    (Number(scenario.risk_pct) || 0);
  const totalOhHigh =
    (Number(scenario.labor_high_pct) || 0) +
    (Number(scenario.ops_high_pct) || 0) +
    (Number(scenario.risk_pct) || 0);

  const channels = simulation?.channel_previews ?? [];
  const chStatus = simulation?.channel_preview_status ?? "PRICE_NOT_SET";

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">
              Parameter Overhead &amp; Target Margin
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Semua persentase dihitung di atas total <strong>Bahan + Kemasan</strong> ({formatRp(baseMaterial)}/batch).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={`Total Beban: ${totalOhLow.toFixed(0)}% – ${totalOhHigh.toFixed(0)}%`}
              tone="info"
            />
            {!disabled ? (
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() =>
                  onScenarioChange({
                    labor_low_pct: "20",
                    labor_high_pct: "30",
                    ops_low_pct: "10",
                    ops_high_pct: "20",
                    risk_pct: "5",
                    profit_low_pct: "30",
                    profit_high_pct: "50",
                    benchmark_margin_pct: "",
                  })
                }
                className="min-h-8 gap-1 px-2.5 text-[11px]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset Standar
              </ActionButton>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1">
              <StudioFieldLabel label={f.label} guide={f.guide} />
              <input
                inputMode="decimal"
                disabled={disabled}
                value={String(scenario[f.key] ?? "")}
                placeholder={f.placeholder}
                {...zeroSelectInputProps}
                onChange={(e) =>
                  onScenarioChange({
                    [f.key]:
                      f.key === "benchmark_margin_pct"
                        ? sanitizePercentInput(e.target.value)
                        : sanitizeDecimalInput(e.target.value),
                  })
                }
                className={NUM_INPUT_CLS}
              />
              <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">{f.hint}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 py-2 text-[11px] text-[var(--text-muted)]">
          <span>
            Margin Benchmark default diatur di{" "}
            <strong className="text-[var(--text)]">Pengaturan → Profil &amp; Pajak</strong>.
          </span>
          <Link
            href="/settings/profile"
            target="_blank"
            className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
          >
            Ubah Default Tenant
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">
              Simulasi Fee Kanal Pembayaran
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Biaya flat gateway dibagi rata per{" "}
              <strong className="font-mono">{scenario.avg_order_qty || 1}</strong> unit/transaksi mengikuti aturan{" "}
              <strong>penanggung biaya</strong> aktif di Pengaturan Payment Gateway.
            </p>
          </div>
          {chStatus === "USING_BENCHMARK" ? (
            <StatusBadge
              label={`Estimasi Harga Saran (${formatRp(simulation?.channel_preview_basis_price)})`}
              tone="info"
            />
          ) : chStatus === "READY" ? (
            <StatusBadge label={`${channels.length} Kanal Aktif`} tone="success" />
          ) : null}
        </div>

        {chStatus === "NO_ACTIVE_CHANNELS" ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/30 p-5">
            <EmptyState
              title="Belum ada kanal pembayaran aktif"
              description="Aktifkan minimal satu kanal (mis. QRIS, VA, atau E-Wallet) pada Pengaturan Payment Gateway agar sistem bisa menghitung beban fee dan laba bersih per kanal."
            />
            <div className="mt-3 flex justify-center">
              <Link
                href="/settings/payment-gateway"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
              >
                Buka Pengaturan Payment Gateway
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <>
            {chStatus === "USING_BENCHMARK" && !disabled && bench > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--info)]/35 bg-[var(--info-bg)]/45 px-3 py-2 text-xs text-[var(--info-fg)]">
                <span>
                  Harga jual masih Rp 0, jadi tabel ini menggunakan <strong>Harga Saran ({formatRp(bench)})</strong> sebagai estimasi.
                </span>
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => onApplySuggestedPrice(bench)}
                  className="min-h-8 px-2.5 text-[11px]"
                >
                  Terapkan Harga Saran
                </ActionButton>
              </div>
            ) : null}

            <CraftTable<Record<string, unknown>>
              tableId="plan-channel-previews"
              tier="basic"
              language="id"
              data={channels as unknown as Array<Record<string, unknown>>}
              emptyMessage="Tambahkan minimal 1 bahan terlebih dahulu untuk menghitung simulasi fee kanal."
              columns={[
                {
                  key: "label",
                  label_id: "Kanal",
                  label_en: "Channel",
                  render: (v, r) => (
                    <div>
                      <p className="text-xs font-semibold text-[var(--text)]">{String(v ?? "")}</p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">
                        {String(r.provider ?? "")} · {String(r.bearer ?? "")}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "fee_per_order",
                  label_id: "Fee / Order",
                  label_en: "Order Fee",
                  align: "right",
                  render: (v) => (
                    <span className="font-mono text-xs tabular-nums">{formatRp(String(v ?? 0))}</span>
                  ),
                },
                {
                  key: "fee_per_unit_merchant",
                  label_id: "Beban Toko / Unit",
                  label_en: "Merchant / Unit",
                  align: "right",
                  render: (v) => (
                    <span className="font-mono text-xs tabular-nums text-[var(--warning-fg)]">
                      {formatRp(String(v ?? 0))}
                    </span>
                  ),
                },
                {
                  key: "net_profit_unit_low_after_fee",
                  label_id: "Laba Bersih / Unit",
                  label_en: "Net Profit / Unit",
                  align: "right",
                  render: (v, r) => (
                    <span className="font-mono text-xs font-bold tabular-nums text-[var(--text)]">
                      {formatRp(String(v ?? 0))} – {formatRp(String(r.net_profit_unit_high_after_fee ?? 0))}
                    </span>
                  ),
                },
                {
                  key: "net_margin_pct_low_after_fee",
                  label_id: "Margin Low",
                  label_en: "Low Margin",
                  align: "right",
                  render: (v) => (
                    <span className="font-mono text-xs tabular-nums">{formatPct(String(v ?? 0))}</span>
                  ),
                },
              ]}
            />
          </>
        )}
      </SurfaceCard>
    </div>
  );
}
