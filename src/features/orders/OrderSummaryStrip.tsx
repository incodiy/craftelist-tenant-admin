"use client";

import { Clock, Flame, formatIdr, ReceiptText, StatCard, Wallet } from "@craftelist/ui/primitives";
import type { ReactNode } from "react";
import type { OrderSummary } from "@/lib/f5-api";
import { parseDecimalToScaled } from "@/features/pos/pos-utils";

export type KpiFilter = "all" | "awaiting" | "active" | "outstanding";

function pctBig(part: bigint, whole: bigint): number {
  if (whole <= BigInt(0)) return 0;
  return Number((part * BigInt(100)) / whole);
}

function pctNum(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function OrderSummaryStrip({
  summary,
  loading,
  activeFilter,
  onSelectFilter,
  pulseTrailing,
}: {
  summary: OrderSummary | null | undefined;
  loading: boolean;
  activeFilter: KpiFilter;
  onSelectFilter: (filter: KpiFilter) => void;
  pulseTrailing?: ReactNode;
}) {
  const total = summary?.total ?? 0;
  const poCount = summary?.po_count ?? 0;
  const walkInCount = summary?.walk_in_count ?? 0;
  const awaiting = summary?.awaiting_count ?? 0;
  const confirmed = summary?.confirmed_count ?? 0;
  const inProd = summary?.in_prod_count ?? 0;
  const ready = summary?.ready_count ?? 0;
  const completed = summary?.completed_count ?? 0;
  const terminal = summary?.terminal_count ?? 0;
  const active = confirmed + inProd + ready;
  const outstandingCount = summary?.outstanding_count ?? 0;

  const grossScaled = parseDecimalToScaled(summary?.gross_total);
  const paidScaled = parseDecimalToScaled(summary?.paid_total);
  const paidPct = pctBig(paidScaled, grossScaled);
  const awaitingPct = pctNum(awaiting, total);
  const activePct = pctNum(active, total);
  const donePct = pctNum(completed, total);

  const toggle = (next: KpiFilter) => onSelectFilter(activeFilter === next ? "all" : next);

  const segments: Array<{
    id: string;
    label: string;
    count: number;
    color: string;
    filter: KpiFilter;
    highlighted: boolean;
  }> = [
    {
      id: "awaiting",
      label: "Menunggu",
      count: awaiting,
      color: "bg-[var(--warning)]",
      filter: "awaiting",
      highlighted: activeFilter === "all" || activeFilter === "awaiting" || activeFilter === "outstanding",
    },
    {
      id: "process",
      label: "Dikonfirmasi / Produksi",
      count: confirmed + inProd,
      color: "bg-[var(--info)]",
      filter: "active",
      highlighted: activeFilter === "all" || activeFilter === "active" || activeFilter === "outstanding",
    },
    {
      id: "ready_done",
      label: "Siap / Selesai",
      count: ready + completed,
      color: "bg-[var(--success)]",
      filter: "all",
      highlighted: activeFilter === "all" || activeFilter === "active",
    },
    {
      id: "terminal",
      label: "Void / Refund / Exp",
      count: terminal,
      color: "bg-[var(--danger)]",
      filter: "all",
      highlighted: activeFilter === "all",
    },
  ];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatCard
          compact
          label="Total Pesanan"
          value={total}
          subtitle={`${poCount} PO · ${walkInCount} Walk-In`}
          icon={<ReceiptText className="h-3.5 w-3.5" />}
          tone="neutral"
          loading={loading}
          progress={donePct}
          progressLabel={`${donePct}% selesai`}
          active={activeFilter === "all"}
          onClick={() => onSelectFilter("all")}
        />
        <StatCard
          compact
          label="Menunggu Verifikasi"
          value={awaiting}
          subtitle={awaiting > 0 ? "Perlu review / bayar segera" : "Tidak ada antrean"}
          icon={<Clock className="h-3.5 w-3.5" />}
          tone="warning"
          pulse={awaiting > 0}
          loading={loading}
          progress={awaitingPct}
          progressLabel={`${awaiting}/${total} (${awaitingPct}%)`}
          active={activeFilter === "awaiting"}
          onClick={() => toggle("awaiting")}
        />
        <StatCard
          compact
          label="Diproses / Siap"
          value={active}
          subtitle={`${confirmed} Konfirmasi · ${inProd} Prod · ${ready} Siap`}
          icon={<Flame className="h-3.5 w-3.5" />}
          tone="info"
          loading={loading}
          progress={activePct}
          active={activeFilter === "active"}
          onClick={() => toggle("active")}
        />
        <StatCard
          compact
          label="Sisa Piutang PO"
          value={formatIdr(summary?.outstanding_total ?? "0")}
          subtitle={`${outstandingCount} belum lunas · ${paidPct}% masuk`}
          icon={<Wallet className="h-3.5 w-3.5" />}
          tone="primary"
          loading={loading}
          progress={paidPct}
          active={activeFilter === "outstanding"}
          onClick={() => toggle("outstanding")}
        />
      </div>

      {(!loading && total > 0) || pulseTrailing ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-[var(--border)]/80 bg-[var(--surface)] px-3.5 py-2 text-[11px]">
          {!loading && total > 0 ? (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex h-2 w-24 shrink-0 gap-0.5 overflow-hidden rounded-full bg-[var(--surface-elevated)] sm:w-32">
                {segments.map((seg) =>
                  seg.count > 0 ? (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => toggle(seg.filter)}
                      className={`h-full rounded-full transition-all duration-300 ${seg.color} ${
                        seg.highlighted ? "opacity-100" : "opacity-20 hover:opacity-60"
                      }`}
                      style={{ width: `${(seg.count / total) * 100}%` }}
                      title={`${seg.label}: ${seg.count} pesanan — klik untuk filter`}
                      aria-label={`Filter ${seg.label}: ${seg.count} pesanan`}
                    />
                  ) : null,
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[var(--text-muted)]">
                {segments.map((seg) => (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => toggle(seg.filter)}
                    className={`inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-medium transition-all duration-200 hover:text-[var(--text)] ${
                      seg.highlighted ? "opacity-100" : "opacity-35 hover:opacity-80"
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${seg.color}`} aria-hidden="true" />
                    <span>{seg.label}</span>
                    <span className="font-mono font-bold text-[var(--text)] tabular-nums">{seg.count}</span>
                  </button>
                ))}
                {activeFilter !== "all" ? (
                  <span className="rounded-full bg-[var(--primary)]/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                    Filter aktif
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <div />
          )}
          {pulseTrailing ? <div className="flex flex-wrap items-center gap-1.5">{pulseTrailing}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
