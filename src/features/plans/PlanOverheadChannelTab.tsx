"use client";

import { CraftTable } from "@craftelist/ui/table";
import { StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { PlanSimulationOutputDto } from "@/lib/product-studio-api";
import { formatPct, formatRp, NUM_INPUT_CLS, type PlanScenarioFormState } from "./plan-helpers";

interface PlanOverheadChannelTabProps {
  scenario: PlanScenarioFormState;
  simulation?: PlanSimulationOutputDto | null;
  disabled?: boolean;
  onScenarioChange: (patch: Partial<PlanScenarioFormState>) => void;
}

export function PlanOverheadChannelTab({
  scenario,
  simulation,
  disabled = false,
  onScenarioChange,
}: PlanOverheadChannelTabProps) {
  const fields: Array<{ key: keyof PlanScenarioFormState; label: string; placeholder?: string }> = [
    { key: "labor_low_pct", label: "Tenaga Kerja Rendah (%)" },
    { key: "labor_high_pct", label: "Tenaga Kerja Tinggi (%)" },
    { key: "ops_low_pct", label: "Operasional Rendah (%)" },
    { key: "ops_high_pct", label: "Operasional Tinggi (%)" },
    { key: "risk_pct", label: "Cadangan Risiko (%)" },
    { key: "profit_low_pct", label: "Target Profit Rendah (%)" },
    { key: "profit_high_pct", label: "Target Profit Tinggi (%)" },
    { key: "benchmark_margin_pct", label: "Margin Benchmark Override (%)", placeholder: "Kosong = ikut profil tenant" },
  ];

  const channels = simulation?.channel_previews ?? [];

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Parameter Overhead &amp; Margin Skenario</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Biaya tenaga kerja, operasional, dan risiko dihitung server-authoritative di atas bahan baku + kemasan.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--text-muted)]">{f.label}</label>
              <input
                disabled={disabled}
                value={String(scenario[f.key] ?? "")}
                placeholder={f.placeholder}
                onChange={(e) => onScenarioChange({ [f.key]: e.target.value })}
                className={NUM_INPUT_CLS}
              />
            </div>
          ))}
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">Simulasi Fee Kanal Pembayaran</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Biaya flat gateway dibagi rata terhadap asumsi{" "}
              <strong className="font-mono">{scenario.avg_order_qty || 1}</strong> unit/transaksi dan mengikuti konfigurasi{" "}
              <strong>penanggung biaya</strong> aktif di Pengaturan Payment Gateway.
            </p>
          </div>
          {channels.length > 0 ? (
            <StatusBadge label={`${channels.length} Kanal Aktif`} tone="info" />
          ) : null}
        </div>

        <CraftTable<Record<string, unknown>>
          tableId="plan-channel-previews"
          tier="basic"
          language="id"
          data={channels as unknown as Array<Record<string, unknown>>}
          emptyMessage="Isi Target Harga Jual (> Rp 0) dan pastikan ada kanal aktif di Pengaturan Payment Gateway."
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
              render: (v) => <span className="font-mono text-xs tabular-nums">{formatRp(String(v ?? 0))}</span>,
            },
            {
              key: "fee_per_unit_merchant",
              label_id: "Beban Toko / Unit",
              label_en: "Merchant / Unit",
              align: "right",
              render: (v) => <span className="font-mono text-xs tabular-nums text-[var(--warning-fg)]">{formatRp(String(v ?? 0))}</span>,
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
              render: (v) => <span className="font-mono text-xs tabular-nums">{formatPct(String(v ?? 0))}</span>,
            },
          ]}
        />
      </SurfaceCard>
    </div>
  );
}
