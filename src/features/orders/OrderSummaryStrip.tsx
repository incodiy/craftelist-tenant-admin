"use client";

import { Clock, Flame, formatIdr, ReceiptText, StatCard, Wallet } from "@craftelist/ui/primitives";
import { useMemo } from "react";
import type { OrderRecord } from "@/lib/f5-api";
import { TERMINAL_ORDER_STATUSES } from "./orderColumns";

export type KpiFilter = "all" | "awaiting" | "active" | "outstanding";

export function OrderSummaryStrip({
  orders,
  loading,
  activeFilter,
  onSelectFilter,
}: {
  orders: OrderRecord[];
  loading: boolean;
  activeFilter: KpiFilter;
  onSelectFilter: (filter: KpiFilter) => void;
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
      totalGross,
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
  }> = [
    { id: "awaiting", label: "Menunggu", count: stats.awaiting, color: "bg-[var(--warning)]", filter: "awaiting" },
    { id: "process", label: "Dikonfirmasi / Produksi", count: stats.confirmed + stats.inProd, color: "bg-[var(--info)]", filter: "active" },
    { id: "ready_done", label: "Siap / Selesai", count: stats.ready + stats.completed, color: "bg-[var(--success)]", filter: "all" },
    { id: "terminal", label: "Void / Refund", count: stats.terminal, color: "bg-[var(--danger)]", filter: "all" },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Pesanan"
          value={stats.total}
          subtitle={`${stats.poCount} Pre-Order · ${stats.walkInCount} Walk-in`}
          icon={<ReceiptText className="h-4 w-4" />}
          tone="neutral"
          loading={loading}
          progress={stats.donePct}
          progressLabel={`${stats.donePct}% selesai`}
          active={activeFilter === "all"}
          onClick={() => onSelectFilter("all")}
        />
        <StatCard
          label="Menunggu Pembayaran / Bukti"
          value={stats.awaiting}
          subtitle={stats.awaiting > 0 ? "Perlu verifikasi kasir segera" : "Tidak ada antrean verifikasi"}
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
          pulse={stats.awaiting > 0}
          loading={loading}
          progress={stats.awaitingPct}
          progressLabel={`${stats.awaiting} dari ${stats.total} pesanan (${stats.awaitingPct}%)`}
          active={activeFilter === "awaiting"}
          onClick={() => toggle("awaiting")}
        />
        <StatCard
          label="Sedang Diproses / Siap"
          value={stats.active}
          subtitle="Alur produksi aktif hari ini"
          icon={<Flame className="h-4 w-4" />}
          tone="info"
          loading={loading}
          progress={stats.activePct}
          progressLabel={`${stats.active} dari ${stats.total} pesanan (${stats.activePct}%)`}
          footer={
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-[var(--info-bg)] px-1.5 py-0.5 text-[var(--info-fg)]">
                {stats.confirmed} Konfirmasi
              </span>
              <span className="rounded-md bg-[var(--info-bg)] px-1.5 py-0.5 text-[var(--info-fg)]">
                {stats.inProd} Produksi
              </span>
              <span className="rounded-md bg-[var(--success-bg)] px-1.5 py-0.5 text-[var(--success-fg)]">
                {stats.ready} Siap
              </span>
            </div>
          }
          active={activeFilter === "active"}
          onClick={() => toggle("active")}
        />
        <StatCard
          label="Total Sisa Piutang PO"
          value={formatIdr(String(stats.outstanding))}
          subtitle={`${stats.outstandingCount} pesanan belum lunas`}
          icon={<Wallet className="h-4 w-4" />}
          tone="primary"
          loading={loading}
          progress={stats.paidPct}
          progressLabel={`Terbayar ${stats.paidPct}% · ${formatIdr(String(stats.totalPaid))} masuk`}
          active={activeFilter === "outstanding"}
          onClick={() => toggle("outstanding")}
        />
      </div>

      {!loading && stats.total > 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[0_1px_2px_rgba(35,23,18,0.03)]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[var(--text)]">Distribusi Status Pesanan</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--text-muted)]">
              {segments.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => onSelectFilter(seg.filter)}
                  className="inline-flex items-center gap-1.5 font-medium transition hover:text-[var(--text)]"
                >
                  <span className={`h-2 w-2 rounded-full ${seg.color}`} aria-hidden="true" />
                  <span>{seg.label}</span>
                  <span className="font-mono font-bold text-[var(--text)] tabular-nums">{seg.count}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
            {segments.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.id}
                  className={`h-full transition-all duration-300 ${seg.color}`}
                  style={{ width: `${(seg.count / stats.total) * 100}%` }}
                  title={`${seg.label}: ${seg.count} pesanan`}
                />
              ) : null,
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
