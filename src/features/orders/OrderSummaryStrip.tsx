"use client";

import { Clock, Flame, formatIdr, ReceiptText, StatCard, Wallet } from "@craftelist/ui/primitives";
import { useMemo, type ReactNode } from "react";
import type { OrderRecord } from "@/lib/f5-api";
import { TERMINAL_ORDER_STATUSES } from "./orderColumns";

export type KpiFilter = "all" | "awaiting" | "active" | "outstanding";

export function OrderSummaryStrip({
  orders,
  loading,
  activeFilter,
  onSelectFilter,
  pulseTrailing,
}: {
  orders: OrderRecord[];
  loading: boolean;
  activeFilter: KpiFilter;
  onSelectFilter: (filter: KpiFilter) => void;
  /** Optional inline slot docked to the right side of the 1-line distribution pulse bar (e.g. upcoming PO quotas). */
  pulseTrailing?: ReactNode;
}) {
  const stats = useMemo(() => {
    const total = orders.length;
    const poCount = orders.filter((o) => o.order_type === "PRE_ORDER").length;
    const walkInCount = orders.filter((o) => o.order_type === "WALK_IN").length;
    const awaiting = orders.filter(
      (o) => o.status === "AWAITING_VERIFICATION" || o.status === "PENDING_PAYMENT",
    ).length;
    const confirmed = orders.filter((o) => o.status === "CONFIRMED").length;
    const inProd = orders.filter((o) => o.status === "IN_PRODUCTION").length;
    const ready = orders.filter((o) => o.status === "READY").length;
    const completed = orders.filter((o) => o.status === "COMPLETED").length;
    const terminal = orders.filter((o) => TERMINAL_ORDER_STATUSES.includes(o.status)).length;
    const active = confirmed + inProd + ready;

    const validOrders = orders.filter((o) => !TERMINAL_ORDER_STATUSES.includes(o.status));
    const totalGross = validOrders.reduce((acc, o) => acc + Number(o.total_amount ?? 0), 0);
    const totalPaid = validOrders.reduce((acc, o) => acc + Number(o.paid_amount ?? 0), 0);
    const outstandingOrders = validOrders.filter((o) => Number(o.balance_due ?? 0) > 0);
    const outstanding = outstandingOrders.reduce((acc, o) => acc + Number(o.balance_due ?? 0), 0);

    const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

    return {
      total,
      poCount,
      walkInCount,
      awaiting,
      confirmed,
      inProd,
      ready,
      completed,
      terminal,
      active,
      totalPaid,
      outstanding,
      outstandingCount: outstandingOrders.length,
      paidPct: pct(totalPaid, totalGross),
      awaitingPct: pct(awaiting, total),
      activePct: pct(active, total),
      donePct: pct(completed, total),
    };
  }, [orders]);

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
      count: stats.awaiting,
      color: "bg-[var(--warning)]",
      filter: "awaiting",
      highlighted: activeFilter === "all" || activeFilter === "awaiting" || activeFilter === "outstanding",
    },
    {
      id: "process",
      label: "Dikonfirmasi / Produksi",
      count: stats.confirmed + stats.inProd,
      color: "bg-[var(--info)]",
      filter: "active",
      highlighted: activeFilter === "all" || activeFilter === "active" || activeFilter === "outstanding",
    },
    {
      id: "ready_done",
      label: "Siap / Selesai",
      count: stats.ready + stats.completed,
      color: "bg-[var(--success)]",
      filter: "all",
      highlighted: activeFilter === "all" || activeFilter === "active",
    },
    {
      id: "terminal",
      label: "Void / Refund",
      count: stats.terminal,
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
          value={stats.total}
          subtitle={`${stats.poCount} PO · ${stats.walkInCount} Walk-In`}
          icon={<ReceiptText className="h-3.5 w-3.5" />}
          tone="neutral"
          loading={loading}
          progress={stats.donePct}
          progressLabel={`${stats.donePct}% selesai`}
          active={activeFilter === "all"}
          onClick={() => onSelectFilter("all")}
        />
        <StatCard
          compact
          label="Menunggu Verifikasi"
          value={stats.awaiting}
          subtitle={stats.awaiting > 0 ? "Perlu verifikasi segera" : "Tidak ada antrean"}
          icon={<Clock className="h-3.5 w-3.5" />}
          tone="warning"
          pulse={stats.awaiting > 0}
          loading={loading}
          progress={stats.awaitingPct}
          progressLabel={`${stats.awaiting}/${stats.total} (${stats.awaitingPct}%)`}
          active={activeFilter === "awaiting"}
          onClick={() => toggle("awaiting")}
        />
        <StatCard
          compact
          label="Diproses / Siap"
          value={stats.active}
          subtitle={`${stats.confirmed} Konfirmasi · ${stats.inProd} Prod · ${stats.ready} Siap`}
          icon={<Flame className="h-3.5 w-3.5" />}
          tone="info"
          loading={loading}
          progress={stats.activePct}
          active={activeFilter === "active"}
          onClick={() => toggle("active")}
        />
        <StatCard
          compact
          label="Sisa Piutang PO"
          value={formatIdr(String(stats.outstanding))}
          subtitle={`${stats.outstandingCount} belum lunas · ${stats.paidPct}% masuk`}
          icon={<Wallet className="h-3.5 w-3.5" />}
          tone="primary"
          loading={loading}
          progress={stats.paidPct}
          active={activeFilter === "outstanding"}
          onClick={() => toggle("outstanding")}
        />
      </div>

      {(!loading && stats.total > 0) || pulseTrailing ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-[var(--border)]/80 bg-[var(--surface)] px-3.5 py-2 text-[11px]">
          {!loading && stats.total > 0 ? (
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
                      style={{ width: `${(seg.count / stats.total) * 100}%` }}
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
