"use client";

import {
  CraftSlidingTabs,
  EmptyState,
  InfoTooltip,
  PieChart as PieIcon,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { OwnerCockpitData } from "@/lib/cockpit-api";
import {
  CASH_SEGMENT_META,
  CHANNEL_LABELS,
  DONUT_PALETTE,
  formatRpCompact,
  formatRpExact,
  toNum,
} from "./cockpit-utils";

export type DonutTabMode = "cash" | "channel" | "payment";

interface SliceRow {
  key: string;
  label: string;
  value: number;
  count: number;
  color: string;
}

export interface CockpitBreakdownDonutProps {
  data: OwnerCockpitData;
  tab: DonutTabMode;
  onTabChange: (tab: DonutTabMode) => void;
  activeChannel: string | null;
  activePaymentMethodId: string | null;
  activeEntryKind: string | null;
  onSelectCashSegment: (segmentKey: string) => void;
  onSelectChannel: (channel: string) => void;
  onSelectPaymentMethod: (id: string) => void;
}

function DonutTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: SliceRow }>;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-2.5 text-xs shadow-xl backdrop-blur-md">
      <p className="font-bold text-[var(--text)]">{row.label}</p>
      <p className="mt-1 font-mono font-semibold tabular-nums" style={{ color: row.color }}>
        {formatRpExact(row.value)}
      </p>
      <p className="text-[10px] text-[var(--text-muted)]">{row.count} transaksi · klik untuk filter</p>
    </div>
  );
}

export function CockpitBreakdownDonut({
  data,
  tab,
  onTabChange,
  activeChannel,
  activePaymentMethodId,
  activeEntryKind,
  onSelectCashSegment,
  onSelectChannel,
  onSelectPaymentMethod,
}: CockpitBreakdownDonutProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const slices: SliceRow[] =
    tab === "cash"
      ? data.cash_out_breakdown.map((s) => {
          const meta = CASH_SEGMENT_META[s.segment_key] ?? CASH_SEGMENT_META.OTHER_OUT;
          return {
            key: s.segment_key,
            label: meta.label,
            value: toNum(s.amount),
            count: s.tx_count,
            color: meta.color,
          };
        })
      : tab === "channel"
        ? data.channel_mix.map((c, idx) => ({
            key: c.channel,
            label: CHANNEL_LABELS[c.channel] ?? c.channel,
            value: toNum(c.revenue),
            count: c.orders_count,
            color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
          }))
        : data.payment_method_mix.map((pm, idx) => ({
            key: pm.payment_method_id,
            label: pm.name,
            value: toNum(pm.amount),
            count: pm.tx_count,
            color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
          }));

  const total = slices.reduce((acc, s) => acc + s.value, 0);
  const activeKey =
    tab === "cash"
      ? activeEntryKind
      : tab === "channel"
        ? activeChannel
        : activePaymentMethodId;

  const handleSelect = (key: string) => {
    if (tab === "cash") onSelectCashSegment(key);
    else if (tab === "channel") onSelectChannel(key);
    else onSelectPaymentMethod(key);
  };

  return (
    <SurfaceCard className="flex min-w-0 flex-col justify-between gap-3 p-4">
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5">
          <PieIcon className="h-4 w-4 text-[var(--primary)]" />
          <h2 className="text-sm font-bold text-[var(--text)]">Komposisi &amp; Filter Silang</h2>
          <InfoTooltip
            title="Klik Irisan untuk Cross-Filter"
            content="Pilih irisan pada Alokasi Kas untuk melihat buku kas, Kanal untuk menyaring seluruh grafik & Top SKU, atau Metode Bayar untuk menyaring tabel pembayaran."
          />
        </div>
        <CraftSlidingTabs
          ariaLabel="Dimensi Komposisi"
          activeId={tab}
          onChange={(v) => onTabChange(v as DonutTabMode)}
          tabs={[
            { id: "cash", label: "Kas Keluar" },
            { id: "channel", label: "Kanal" },
            { id: "payment", label: "Bayar" },
          ]}
        />
      </div>

      {slices.length === 0 || total <= 0 ? (
        <div className="flex min-h-[210px] items-center justify-center">
          <EmptyState
            title="Belum ada komposisi"
            description="Tidak ada transaksi pada kategori dan periode yang dipilih."
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative h-[180px] w-full min-w-0 [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none [&_svg]:outline-none">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart accessibilityLayer={false}>
                  <Pie
                    data={slices}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={2}
                    stroke="var(--surface)"
                    strokeWidth={2}
                    cursor="pointer"
                    onClick={(_d, idx) => {
                      const s = slices[idx];
                      if (s) handleSelect(s.key);
                    }}
                  >
                    {slices.map((s) => (
                      <Cell
                        key={s.key}
                        fill={s.color}
                        fillOpacity={activeKey && activeKey !== s.key ? 0.3 : 1}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-full bg-[var(--surface-elevated)]" />
            )}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-medium text-[var(--text-muted)]">Total</span>
              <span className="font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                {formatRpCompact(total)}
              </span>
            </div>
          </div>

          <ul className="space-y-1.5">
            {slices.map((s) => {
              const pct = total > 0 ? (s.value / total) * 100 : 0;
              const isSelected = activeKey === s.key;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => handleSelect(s.key)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition ${
                      isSelected
                        ? "border-[var(--primary)] bg-[var(--primary)]/10"
                        : "border-transparent bg-[var(--surface-elevated)]/60 hover:border-[var(--border)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate font-medium text-[var(--text)]">{s.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      <strong className="text-[var(--text)]">{formatRpCompact(s.value)}</strong>{" "}
                      ({pct.toFixed(0)}%)
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </SurfaceCard>
  );
}
