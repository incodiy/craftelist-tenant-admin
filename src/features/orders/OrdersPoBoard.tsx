"use client";

import Link from "next/link";
import { CraftReservationCountdown } from "@craftelist/ui/payment";
import {
  AlertTriangle,
  EmptyState,
  formatIdr,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { addDaysToIsoDate } from "@/lib/date-utils";
import type { OrderRecord, PoQuota } from "@/lib/f5-api";
import { hasPositiveBalance, ORDER_STATUS_META } from "./orderColumns";

export function OrdersPoBoard({
  orders,
  quotas,
  todayIso,
  busy,
  statusFilter = "",
  canAdvanceKitchen,
  onAdvance,
  onReviewVerify,
}: {
  orders: OrderRecord[];
  quotas: PoQuota[];
  todayIso: string;
  busy: boolean;
  statusFilter?: string;
  canAdvanceKitchen: boolean;
  onAdvance: (id: string, target: "IN_PRODUCTION" | "READY") => void;
  onReviewVerify: (order: OrderRecord) => void;
}) {
  const showInactive = Boolean(statusFilter);
  const poOrders = orders.filter(
    (o) =>
      o.order_type === "PRE_ORDER" &&
      (showInactive || !["VOIDED", "REFUNDED", "EXPIRED", "COMPLETED"].includes(o.status)),
  );

  if (poOrders.length === 0) {
    return (
      <SurfaceCard className="p-6">
        <EmptyState
          title="Tidak ada Pre-Order aktif pada filter ini"
          description="Papan Produksi PO mengelompokkan pesanan PO aktif berdasarkan tanggal ambil."
        />
      </SurfaceCard>
    );
  }

  const d1 = addDaysToIsoDate(todayIso, 1);
  const d2 = addDaysToIsoDate(todayIso, 2);
  const quotaByDate = new Map<string, { used: number; limit: number; closed: boolean }>();
  for (const q of quotas) {
    const prev = quotaByDate.get(q.target_date) ?? { used: 0, limit: 0, closed: false };
    quotaByDate.set(q.target_date, {
      used: prev.used + q.quota_reserved + q.quota_confirmed,
      limit: prev.limit + q.quota_limit,
      closed: prev.closed || q.is_closed,
    });
  }

  const buckets: Array<{ key: string; title: string; date?: string; items: OrderRecord[] }> = [
    { key: "today", title: "Hari Ini", date: todayIso, items: poOrders.filter((o) => o.pickup_date === todayIso) },
    { key: "h1", title: "Besok (H+1)", date: d1, items: poOrders.filter((o) => o.pickup_date === d1) },
    { key: "h2", title: "Lusa (H+2)", date: d2, items: poOrders.filter((o) => o.pickup_date === d2) },
    {
      key: "other",
      title: "Lainnya / > H+2",
      items: poOrders.filter((o) => o.pickup_date !== todayIso && o.pickup_date !== d1 && o.pickup_date !== d2),
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {buckets.map((bucket) => {
        const qInfo = bucket.date ? quotaByDate.get(bucket.date) : undefined;
        return (
          <SurfaceCard key={bucket.key} className="flex min-h-[220px] flex-col gap-2.5 p-3">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
              <div>
                <h3 className="text-xs font-bold text-[var(--text)]">{bucket.title}</h3>
                {bucket.date ? (
                  <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">{bucket.date}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5">
                {qInfo ? (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      qInfo.closed
                        ? "bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                        : "bg-[var(--surface-elevated)] text-[var(--primary)]"
                    }`}
                  >
                    {qInfo.closed ? "LIBUR" : `${qInfo.used}/${qInfo.limit}`}
                  </span>
                ) : null}
                <span className="rounded-full bg-[var(--primary)]/12 px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--primary)] tabular-nums">
                  {bucket.items.length}
                </span>
              </div>
            </div>

            {bucket.items.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-[var(--text-muted)]">Belum ada antrean</p>
            ) : (
              <div className="space-y-2">
                {bucket.items.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] ?? { label: o.status, tone: "neutral" as const };
                  const balPos = hasPositiveBalance(o.balance_due);
                  return (
                    <div
                      key={o.id}
                      className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/45 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <Link href={`/orders/${o.id}`} className="font-mono font-bold text-[var(--primary)] hover:underline">
                          {o.order_no}
                        </Link>
                        {o.queue_label ? (
                          <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text)]">
                            {o.queue_label}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {o.customer_name || "Pelanggan Umum"}
                        {o.fulfillment_type === "DELIVERY" ? " · Kurir" : " · Ambil"}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge label={meta.label} tone={meta.tone} dot />
                        {balPos ? (
                          <span className="rounded-full bg-[var(--warning-bg)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--warning-fg)] tabular-nums">
                            Sisa {formatIdr(o.balance_due)}
                          </span>
                        ) : null}
                        {o.offline_stock_conflict ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--danger-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--danger-fg)]">
                            <AlertTriangle className="h-2.5 w-2.5" /> Stok!
                          </span>
                        ) : null}
                      </div>
                      {o.status === "PENDING_PAYMENT" && o.reservation_expires_at ? (
                        <div className="text-[10px] text-[var(--warning-fg)]">
                          TTL: <CraftReservationCountdown expiresAt={o.reservation_expires_at} />
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between gap-1.5 border-t border-[var(--border)]/60 pt-1.5">
                        <Link href={`/orders/${o.id}`} className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]">
                          Detail →
                        </Link>
                        {o.status === "AWAITING_VERIFICATION" ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onReviewVerify(o)}
                            className="rounded-lg bg-[var(--success)] px-2 py-1 text-[10px] font-semibold text-[var(--on-primary)] transition hover:opacity-90 disabled:opacity-50"
                          >
                            Review
                          </button>
                        ) : o.status === "CONFIRMED" && canAdvanceKitchen ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onAdvance(o.id, "IN_PRODUCTION")}
                            className="rounded-lg bg-[var(--primary)] px-2 py-1 text-[10px] font-semibold text-[var(--primary-fg)] disabled:opacity-50"
                          >
                            Produksi
                          </button>
                        ) : o.status === "IN_PRODUCTION" && canAdvanceKitchen ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onAdvance(o.id, "READY")}
                            className="rounded-lg bg-[var(--info)] px-2 py-1 text-[10px] font-semibold text-[var(--on-primary)] transition hover:opacity-90 disabled:opacity-50"
                          >
                            Siap Ambil
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        );
      })}
    </div>
  );
}
