"use client";

import {
  CraftSlidingTabs,
  EmptyState,
  InfoTooltip,
  ItemThumbnail,
  StatusBadge,
  SurfaceCard,
  TrendingUp,
} from "@craftelist/ui/primitives";
import { useState } from "react";
import type { TopSkuProfit } from "@/lib/cockpit-api";
import { formatRpCompact, formatRpExact, toNum } from "./cockpit-utils";

type SortMetric = "gross_profit" | "net_revenue" | "qty_sold";

export interface CockpitTopSkusCardProps {
  skus: TopSkuProfit[];
}

export function CockpitTopSkusCard({ skus }: CockpitTopSkusCardProps) {
  const [metric, setMetric] = useState<SortMetric>("gross_profit");
  const [showAll, setShowAll] = useState(false);

  const sorted = [...skus].sort((a, b) => toNum(b[metric]) - toNum(a[metric]));
  const visible = showAll ? sorted : sorted.slice(0, 5);
  const maxVal = Math.max(...sorted.map((s) => Math.max(0, toNum(s[metric]))), 1);

  return (
    <SurfaceCard className="min-w-0 space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <TrendingUp className="h-4 w-4 text-[var(--primary)]" />
          <h2 className="text-sm font-bold text-[var(--text)]">
            Peringkat Profit SKU ({showAll ? "Top 10" : "Top 5"})
          </h2>
          <InfoTooltip
            title="Alokasi Diskon Proporsional"
            content="Omzet bersih tiap SKU sudah dikurangi porsi diskon tingkat nota secara proporsional (termasuk nota berpromo) sehingga konsisten dengan Laporan Laba Rugi."
          />
        </div>
        <CraftSlidingTabs
          ariaLabel="Metrik Peringkat SKU"
          activeId={metric}
          onChange={(v) => setMetric(v as SortMetric)}
          tabs={[
            { id: "gross_profit", label: "Laba" },
            { id: "net_revenue", label: "Omzet" },
            { id: "qty_sold", label: "Qty" },
          ]}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Belum ada penjualan selesai"
          description="Selesaikan transaksi POS atau Pre-Order pada rentang periode ini untuk melihat peringkat profit SKU."
        />
      ) : (
        <ul className="space-y-2.5">
          {visible.map((sku, idx) => {
            const val = toNum(sku[metric]);
            const barPct = val > 0 ? Math.max((val / maxVal) * 100, 6) : 0;
            const margin = toNum(sku.margin_pct);
            const disc = toNum(sku.allocated_discount);
            const marginTone =
              margin >= 45 ? "success" : margin >= 25 ? "info" : margin > 0 ? "warning" : "danger";

            return (
              <li
                key={sku.product_variant_id}
                className="rounded-xl border border-[var(--border)]/75 bg-[var(--surface-elevated)]/45 p-3 transition hover:border-[var(--primary)]/40"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--surface)] font-mono text-xs font-bold text-[var(--primary)]">
                    {idx + 1}
                  </span>
                  <ItemThumbnail
                    src={sku.image_url}
                    alt={`${sku.product_name} ${sku.variant_name}`}
                    itemType="FINISHED_GOOD"
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[var(--text)]">
                          {sku.product_name}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {sku.variant_name} · <span className="font-mono">{sku.sku_code}</span> ·{" "}
                          <span className="font-mono tabular-nums">
                            {toNum(sku.qty_sold).toLocaleString("id-ID")} pcs
                          </span>
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge
                          label={`Margin ${margin.toFixed(1).replace(".", ",")}%`}
                          tone={marginTone}
                        />
                        <span className="font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                          {metric === "qty_sold"
                            ? `${toNum(sku.qty_sold).toLocaleString("id-ID")} pcs`
                            : formatRpExact(sku[metric])}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                      <div
                        className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                      <span>Omzet Bersih: <strong className="text-[var(--text)]">{formatRpCompact(sku.net_revenue)}</strong></span>
                      <span>COGS: <strong className="text-[var(--text)]">{formatRpCompact(sku.direct_cogs)}</strong></span>
                      <span>Laba Kotor: <strong className="text-[var(--success-fg)]">{formatRpCompact(sku.gross_profit)}</strong></span>
                      {disc > 0 ? (
                        <span className="rounded bg-[var(--warning-bg)] px-1.5 py-0.5 text-[var(--warning-fg)]">
                          −Diskon nota {formatRpCompact(disc)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {sorted.length > 5 ? (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="w-full rounded-xl border border-[var(--border)] py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
        >
          {showAll ? "Tampilkan Top 5 saja" : `Lihat Semua (${sorted.length} SKU)`}
        </button>
      ) : null}
    </SurfaceCard>
  );
}
