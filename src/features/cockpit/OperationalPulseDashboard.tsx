"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Clock,
  EmptyState,
  ErrorState,
  Flame,
  ReceiptText,
  RefreshCw,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { fetchOperationalPulse } from "@/lib/cockpit-api";
import type { TenantAuthOptions } from "@/lib/api-client";
import { ALERT_CATEGORY_META, formatDateId, ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from "./cockpit-utils";

export interface OperationalPulseDashboardProps {
  auth: TenantAuthOptions;
  roleLabel: string;
}

export function OperationalPulseDashboard({ auth, roleLabel }: OperationalPulseDashboardProps) {
  const query = useQuery({
    queryKey: ["operational-pulse", auth.tenantId],
    queryFn: () => fetchOperationalPulse(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  if (query.isLoading) return <SkeletonBlock className="h-64 w-full" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  const data = query.data?.data;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <StatusBadge label={`Peran Aktif: ${roleLabel}`} tone="info" />
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
            Operational Pulse Harian
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Status shift kasir, antrean Pre-Order, produksi dapur, dan peringatan stok per {formatDateId(data.as_of_date)}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Muat Ulang
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/pos" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 font-semibold text-[var(--text)] transition hover:border-[var(--primary)]">
          Buka Web POS Kasir →
        </Link>
        <Link href="/orders" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 font-semibold text-[var(--text)] transition hover:border-[var(--primary)]">
          Pesanan &amp; Jadwal PO →
        </Link>
        <Link href="/production" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 font-semibold text-[var(--text)] transition hover:border-[var(--primary)]">
          Produksi &amp; Stok Dapur →
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Shift & Order Counters */}
        <SurfaceCard className="space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">Shift Kasir Aktif ({data.active_shifts.length})</h2>
          </div>
          {data.active_shifts.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Belum ada shift kasir berstatus buka.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.active_shifts.map((s) => (
                <li key={s.shift_id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-2.5">
                  <p className="font-bold text-[var(--text)]">{s.outlet_name}</p>
                  <p className="text-[var(--text-muted)]">Kasir: {s.cashier_name}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-[var(--border)]/60 pt-3">
            <p className="mb-2 text-xs font-bold text-[var(--text)]">Beban Order Hari Ini</p>
            <div className="flex flex-wrap gap-1.5">
              {data.today_orders_by_status.length === 0 ? (
                <span className="text-xs text-[var(--text-muted)]">Belum ada antrean order aktif.</span>
              ) : (
                data.today_orders_by_status.map((st) => (
                  <StatusBadge
                    key={st.status}
                    label={`${ORDER_STATUS_LABELS[st.status] ?? st.status}: ${st.count}`}
                    tone={ORDER_STATUS_TONES[st.status] ?? "neutral"}
                  />
                ))
              )}
            </div>
          </div>
        </SurfaceCard>

        {/* PO Pickups */}
        <SurfaceCard className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-[var(--primary)]" />
              <h2 className="text-sm font-bold text-[var(--text)]">Jadwal Ambil PO</h2>
            </div>
            {data.overdue_pickups_count > 0 ? (
              <StatusBadge label={`${data.overdue_pickups_count} lewat`} tone="danger" />
            ) : null}
          </div>
          {data.po_pickups_upcoming.length === 0 ? (
            <EmptyState title="Tidak ada pickup mendesak" description="Seluruh jadwal pengambilan 2 hari ke depan kosong." />
          ) : (
            <ul className="space-y-2 text-xs">
              {data.po_pickups_upcoming.map((p) => (
                <li
                  key={p.order_id}
                  className={`rounded-xl border p-2.5 ${
                    p.is_overdue
                      ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/40"
                      : "border-[var(--border)] bg-[var(--surface-elevated)]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[var(--text)]">{p.order_no}</span>
                    <StatusBadge
                      label={ORDER_STATUS_LABELS[p.status] ?? p.status}
                      tone={ORDER_STATUS_TONES[p.status] ?? "neutral"}
                    />
                  </div>
                  <p className="mt-0.5 text-[var(--text-muted)]">
                    {p.outlet_name} · {formatDateId(p.pickup_date)}
                    {p.is_overdue ? " (Lewat jadwal)" : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SurfaceCard>

        {/* Production Queue & Non-Cost Alerts */}
        <SurfaceCard className="space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">Antrean Dapur</h2>
          </div>
          {data.production_queue.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Tidak ada batch produksi yang menunggu.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.production_queue.map((b) => (
                <li key={b.batch_id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[var(--text)]">{b.batch_code}</span>
                    <StatusBadge
                      label={b.status === "IN_PROGRESS" ? "Diproses" : "Direncanakan"}
                      tone={b.status === "IN_PROGRESS" ? "info" : "neutral"}
                    />
                  </div>
                  <p className="mt-0.5 text-[var(--text-muted)]">
                    {b.recipe_name} · target {b.expected_yield_qty}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-[var(--border)]/60 pt-3">
            <div className="mb-2 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--warning-fg)]" />
              <p className="text-xs font-bold text-[var(--text)]">
                Peringatan Stok ({data.operational_alerts.length})
              </p>
            </div>
            {data.operational_alerts.length === 0 ? (
              <p className="text-xs text-[var(--success-fg)]">Stok &amp; lot FEFO aman.</p>
            ) : (
              <ul className="space-y-1.5 text-[11px]">
                {data.operational_alerts.slice(0, 5).map((al, i) => {
                  const meta = ALERT_CATEGORY_META[al.category];
                  return (
                    <li key={`${al.entity_id}-${i}`} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-elevated)]/60 px-2.5 py-1.5">
                      <span className="truncate font-medium text-[var(--text)]">{al.title}</span>
                      <Link href={meta?.href ?? "/inventory"} className="shrink-0 font-semibold text-[var(--primary)] hover:underline">
                        {meta?.cta ?? "Cek"}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
