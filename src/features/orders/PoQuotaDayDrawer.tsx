"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { CraftReservationCountdown } from "@craftelist/ui/payment";
import {
  ActionButton, AlertTriangle, Calendar, ConfirmDialog, DetailDrawer,
  EmptyState, ErrorState, SkeletonBlock, StatusBadge,
} from "@craftelist/ui/primitives";
import { listPoQuotaOrders, type PoQuotaCalendarDay } from "@/lib/f5-api";
import type { TenantAuthOptions } from "@/lib/api-client";
import { ORDER_STATUS_META } from "./orderColumns";
import { formatQuotaCapacityLabel, getCalendarDayBadge, getCalendarDayUtilizationPct } from "./poQuotaUtils";

export function PoQuotaDayDrawer({
  auth,
  tenantId,
  outletId,
  outletName,
  day,
  todayIso,
  canEdit,
  busy,
  onClose,
  onEdit,
  onToggleClosed,
  onResetOverride,
  onReconcile,
}: {
  auth: TenantAuthOptions;
  tenantId: string | null;
  outletId: string;
  outletName: string;
  day: PoQuotaCalendarDay | null;
  todayIso: string;
  canEdit: boolean;
  busy: boolean;
  onClose: () => void;
  onEdit: (day: PoQuotaCalendarDay) => void;
  onToggleClosed: (day: PoQuotaCalendarDay) => void;
  onResetOverride: (quotaId: string, date: string) => void;
  onReconcile: () => void;
}) {
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const ordersQ = useQuery({
    queryKey: ["po-quota-orders", tenantId, outletId, day?.date],
    queryFn: () => listPoQuotaOrders(auth, { outletId, targetDate: day!.date }),
    enabled: Boolean(day && outletId && tenantId),
  });

  if (!day) return null;

  const badge = getCalendarDayBadge(day);
  const pct = getCalendarDayUtilizationPct(day);
  const used = day.quota_reserved + day.quota_confirmed;
  const isPast = day.date < todayIso;
  const orders = ordersQ.data?.data ?? [];

  const handleToggleClick = () => {
    if (!day.is_closed && (used > 0 || day.actual_reserved + day.actual_confirmed > 0)) {
      setConfirmClose(true);
    } else {
      onToggleClosed(day);
    }
  };

  return (
    <>
      <DetailDrawer
        open
        onClose={onClose}
        variant="drawer"
        title={`Jadwal PO · ${day.date}`}
        subtitle={`${outletName} · ${day.is_override ? "Override Kustom DB" : "Mengikuti Default Outlet"}`}
      >
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={badge.label} tone={badge.tone} dot />
            {day.holiday_name ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--danger-bg)] px-2.5 py-0.5 font-semibold text-[var(--danger-fg)]">
                <Calendar className="h-3 w-3" /> {day.holiday_name}
              </span>
            ) : null}
          </div>

          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3.5">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="font-sans text-[var(--text-muted)]">Batas Efektif</span>
              <span className="font-bold text-[var(--text)]">
                {formatQuotaCapacityLabel(day.quota_limit, day.is_unlimited, day.is_closed)}
              </span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span className="font-sans text-[var(--text-muted)]">Sementara / Terkonfirmasi</span>
              <span>{day.quota_reserved} / {day.quota_confirmed}</span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span className="font-sans text-[var(--text-muted)]">Sisa Tersedia</span>
              <span className="font-bold text-[var(--primary)]">
                {day.is_closed ? "0" : day.is_unlimited ? "∞" : String(day.quota_available)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--surface)]">
              <div
                className={`h-full rounded-full ${day.is_closed || pct >= 100 ? "bg-[var(--danger)]" : pct >= 70 ? "bg-[var(--warning)]" : "bg-[var(--success)]"}`}
                style={{ width: `${day.is_unlimited && !day.is_closed ? 100 : pct}%` }}
              />
            </div>
          </div>

          {day.has_drift ? (
            <div className="space-y-2 rounded-xl border border-[var(--warning)]/45 bg-[var(--warning-bg)] p-3 text-[var(--warning-fg)]">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" /> Terdeteksi Selisih Counter (Drift)
              </p>
              <p className="font-mono text-[11px] tabular-nums">
                Tersimpan: {day.quota_reserved} sementara / {day.quota_confirmed} konfirmasi ·
                Aktual pesanan: {day.actual_reserved} sementara / {day.actual_confirmed} konfirmasi.
              </p>
              {canEdit ? (
                <ActionButton type="button" variant="secondary" disabled={busy} onClick={onReconcile}>
                  Rekonsiliasi Sekarang
                </ActionButton>
              ) : null}
            </div>
          ) : null}

          {canEdit && !isPast ? (
            <div className="flex flex-wrap gap-2">
              <ActionButton type="button" disabled={busy} onClick={() => onEdit(day)}>
                Ubah Batas Kuota
              </ActionButton>
              <ActionButton type="button" variant={day.is_closed ? "secondary" : "danger"} disabled={busy} onClick={handleToggleClick}>
                {day.is_closed ? "Buka Kembali PO" : "Tutup / Liburkan"}
              </ActionButton>
              {day.is_override && day.quota_id && used === 0 ? (
                <ActionButton type="button" variant="secondary" disabled={busy} onClick={() => setConfirmReset(true)}>
                  Reset ke Default
                </ActionButton>
              ) : null}
            </div>
          ) : isPast ? (
            <p className="rounded-lg border border-[var(--border)] px-3 py-2 text-[var(--text-muted)]">
              Tanggal lampau bersifat arsip (read-only).
            </p>
          ) : null}

          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-bold text-[var(--text)]">Pesanan PO pada Tanggal Ini ({orders.length})</h4>
              <Link href="/orders" className="font-semibold text-[var(--primary)] hover:underline">
                Lihat Semua →
              </Link>
            </div>
            {ordersQ.isLoading ? (
              <SkeletonBlock className="h-24 w-full rounded-xl" />
            ) : ordersQ.isError ? (
              <ErrorState message="Gagal memuat daftar pesanan PO pada tanggal ini." onRetry={() => void ordersQ.refetch()} />
            ) : orders.length === 0 ? (
              <EmptyState title="Belum ada pesanan PO" description="Belum ada pesanan Pre-Order yang dijadwalkan untuk tanggal ini." />
            ) : (
              <div className="space-y-2">
                {orders.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] ?? { label: o.status, tone: "neutral" as const };
                  return (
                    <Link
                      key={o.id}
                      href={`/orders/${o.id}`}
                      className="block space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 transition hover:border-[var(--primary)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[var(--primary)]">{o.order_no}</span>
                        <span className="font-mono text-[10px] font-bold tabular-nums text-[var(--text)]">
                          Bobot {o.quota_weight}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {o.customer_name || "Pelanggan Umum"}
                        {o.queue_label ? ` · ${o.queue_label}` : ""}
                        {` · ${o.fulfillment_type === "DELIVERY" ? "Kurir" : "Ambil"}`}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge label={meta.label} tone={meta.tone} dot />
                        <span className="rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--text-muted)]">
                          {o.counts_as === "RESERVED" ? "SEMENTARA" : o.counts_as === "CONFIRMED" ? "TERKONFIRMASI" : "DILEPAS"}
                        </span>
                        {o.status === "PENDING_PAYMENT" && o.reservation_expires_at ? (
                          <span className="text-[10px] text-[var(--warning-fg)]">
                            <CraftReservationCountdown expiresAt={o.reservation_expires_at} />
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DetailDrawer>

      <ConfirmDialog
        open={confirmClose}
        danger
        title="Tutup Tanggal yang Sudah Berisi Pesanan?"
        description={`Tanggal ${day.date} masih memiliki ${used} slot terpakai. Menutup tanggal hanya memblokir PO baru dan tidak membatalkan pesanan lama.`}
        confirmLabel="Ya, Tutup PO Baru"
        onCancel={() => setConfirmClose(false)}
        onConfirm={() => { setConfirmClose(false); onToggleClosed(day); }}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Reset Override ke Default Outlet?"
        description={`Jadwal kustom tanggal ${day.date} akan dihapus dan kembali mengikuti aturan default ${outletName}.`}
        confirmLabel="Reset ke Default"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          if (day.quota_id) onResetOverride(day.quota_id, day.date);
        }}
      />
    </>
  );
}
