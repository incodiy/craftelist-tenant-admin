"use client";

import { Clock, Flame, formatIdr, ReceiptText, StatCard, Wallet, X } from "@craftelist/ui/primitives";
import type { ReactNode } from "react";
import type { OrderSummary } from "@/lib/f5-api";
import { parseDecimalToScaled } from "@/features/pos/pos-utils";
import { ORDER_STATUS_GROUPS } from "./orderColumns";

function pctBig(part: bigint, whole: bigint): number {
  if (whole <= BigInt(0)) return 0;
  return Number((part * BigInt(100)) / whole);
}

function pctNum(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function matchesAnyStatus(statusCsv: string, statuses: string[]): boolean {
  if (!statusCsv) return false;
  const active = statusCsv.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
  return active.some((s) => statuses.includes(s));
}

export function OrderSummaryStrip({
  summary,
  loading,
  statusFilter,
  outstandingOnly,
  onSelectStatus,
  onToggleOutstanding,
  onResetQuick,
  pulseTrailing,
}: {
  summary: OrderSummary | null | undefined;
  loading: boolean;
  statusFilter: string;
  outstandingOnly: boolean;
  onSelectStatus: (statusCsv: string) => void;
  onToggleOutstanding: () => void;
  onResetQuick: () => void;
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

  const toggleStatus = (groupCsv: string) =>
    onSelectStatus(statusFilter === groupCsv ? "" : groupCsv);

  const hasQuickFilter = Boolean(statusFilter || outstandingOnly);

  const segments: Array<{
    id: string;
    label: string;
    count: number;
    color: string;
    groupCsv: string;
    statuses: string[];
  }> = [
    {
      id: "awaiting",
      label: "Menunggu",
      count: awaiting,
      color: "bg-[var(--warning)]",
      groupCsv: ORDER_STATUS_GROUPS.AWAITING,
      statuses: ["PENDING_PAYMENT", "AWAITING_VERIFICATION"],
    },
    {
      id: "process",
      label: "Dikonfirmasi / Produksi",
      count: confirmed + inProd,
      color: "bg-[var(--info)]",
      groupCsv: ORDER_STATUS_GROUPS.PROCESS,
      statuses: ["CONFIRMED", "IN_PRODUCTION"],
    },
    {
      id: "ready_done",
      label: "Siap / Selesai",
      count: ready + completed,
      color: "bg-[var(--success)]",
      groupCsv: ORDER_STATUS_GROUPS.READY_DONE,
      statuses: ["READY", "COMPLETED"],
    },
    {
      id: "terminal",
      label: "Void / Refund / Exp",
      count: terminal,
      color: "bg-[var(--danger)]",
      groupCsv: ORDER_STATUS_GROUPS.TERMINAL,
      statuses: ["VOIDED", "REFUNDED", "EXPIRED"],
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
          active={!hasQuickFilter}
          onClick={onResetQuick}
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
          active={statusFilter === ORDER_STATUS_GROUPS.AWAITING}
          onClick={() => toggleStatus(ORDER_STATUS_GROUPS.AWAITING)}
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
          active={statusFilter === ORDER_STATUS_GROUPS.ACTIVE}
          onClick={() => toggleStatus(ORDER_STATUS_GROUPS.ACTIVE)}
        />
        <StatCard
          compact
          label="Sisa Piutang"
          value={formatIdr(summary?.outstanding_total ?? "0")}
          subtitle={`${outstandingCount} belum lunas · ${paidPct}% masuk`}
          icon={<Wallet className="h-3.5 w-3.5" />}
          tone="primary"
          loading={loading}
          progress={paidPct}
          active={outstandingOnly}
          onClick={onToggleOutstanding}
        />
      </div>

      {(!loading && total > 0) || pulseTrailing ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-[var(--border)]/80 bg-[var(--surface)] px-3.5 py-2 text-[11px]">
          {!loading && total > 0 ? (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex h-3 w-28 shrink-0 gap-0.5 overflow-hidden rounded-full bg-[var(--surface-elevated)] p-0.5 sm:w-36">
                {segments.map((seg) => {
                  if (seg.count <= 0) return null;
                  const lit = !statusFilter || matchesAnyStatus(statusFilter, seg.statuses);
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => toggleStatus(seg.groupCsv)}
                      className={`h-full rounded-full transition-all duration-300 ${seg.color} ${
                        lit ? "opacity-100" : "opacity-25 hover:opacity-70"
                      }`}
                      style={{ width: `${(seg.count / total) * 100}%` }}
                      title={`${seg.label}: ${seg.count} pesanan — klik untuk filter`}
                      aria-label={`Filter ${seg.label}: ${seg.count} pesanan`}
                      aria-pressed={statusFilter === seg.groupCsv}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--text-muted)]">
                {segments.map((seg) => {
                  const isExactActive = statusFilter === seg.groupCsv;
                  const lit = !statusFilter || matchesAnyStatus(statusFilter, seg.statuses);
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => toggleStatus(seg.groupCsv)}
                      aria-pressed={isExactActive}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 font-medium transition-all duration-200 hover:text-[var(--text)] ${
                        isExactActive
                          ? "bg-[var(--primary)]/12 text-[var(--text)] ring-1 ring-[var(--primary)]/50"
                          : lit
                            ? "opacity-100 hover:bg-[var(--surface-elevated)]/70"
                            : "opacity-40 hover:opacity-85"
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${seg.color}`} aria-hidden="true" />
                      <span>{seg.label}</span>
                      <span className="font-mono font-bold text-[var(--text)] tabular-nums">{seg.count}</span>
                    </button>
                  );
                })}
                {hasQuickFilter ? (
                  <button
                    type="button"
                    onClick={onResetQuick}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--primary)]/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20"
                  >
                    Filter aktif <X className="h-2.5 w-2.5" aria-hidden="true" />
                  </button>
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
