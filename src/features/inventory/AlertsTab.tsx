"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getInventoryAlerts } from "@/lib/f4-api";
import { listNotificationLogs, type NotificationLogRecord } from "@/lib/f6c-api";

type LogRow = NotificationLogRecord & Record<string, unknown>;

const LOG_COLUMNS: CraftTableProps<LogRow>["columns"] = [
  { key: "channel", label_id: "Kanal", label_en: "Channel" },
  { key: "event_type", label_id: "Jenis Event", label_en: "Event" },
  {
    key: "recipient_masked",
    label_id: "Penerima (Masked)",
    label_en: "Recipient",
    render: (v) => <span className="font-mono text-xs">{String(v ?? "-")}</span>,
  },
  {
    key: "status",
    label_id: "Status",
    label_en: "Status",
    render: (v) => (
      <StatusBadge
        label={String(v)}
        tone={v === "SENT" ? "success" : v === "FAILED" ? "danger" : "warning"}
      />
    ),
  },
  {
    key: "dedup_key",
    label_id: "Dedup Key (24j)",
    label_en: "Dedup Key",
    render: (v) => <span className="font-mono text-[11px] text-[var(--text-muted)]">{String(v ?? "-")}</span>,
  },
];

export function AlertsTab({ auth }: { auth: TenantAuthOptions }) {
  const [channelFilter, setChannelFilter] = useState("");

  const alertsQ = useQuery({
    queryKey: ["tenant", "inventory-alerts", auth.tenantId],
    queryFn: () => getInventoryAlerts(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const logsQ = useQuery({
    queryKey: ["tenant", "notification-logs", auth.tenantId, channelFilter],
    queryFn: () => listNotificationLogs(auth, { channel: channelFilter || undefined, perPage: 25 }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Panel In-App Alerts (6 Kategori, Cache Redis 45s)</h2>
          {alertsQ.data?.data.generated_at ? (
            <p className="text-xs text-[var(--text-muted)]">Diperbarui: {alertsQ.data.data.generated_at}</p>
          ) : null}
        </div>
        <ActionButton variant="secondary" onClick={() => { void alertsQ.refetch(); void logsQ.refetch(); }}>
          Muat Ulang
        </ActionButton>
      </div>

      {alertsQ.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {alertsQ.isError ? <ErrorState message={alertsQ.error.message} onRetry={() => void alertsQ.refetch()} /> : null}
      {!alertsQ.isLoading && !alertsQ.isError && (alertsQ.data?.data.alerts.length ?? 0) === 0 ? (
        <EmptyState title="Semua aman!" description="Tidak ada peringatan stok menipis, kedaluwarsa, shortage PO, konflik offline, atau margin erosi." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {(alertsQ.data?.data.alerts ?? []).map((a, idx) => (
          <SurfaceCard key={`${a.category}-${a.entity_id}-${idx}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-sm">{a.title}</p>
              <StatusBadge
                label={a.severity}
                tone={a.severity === "CRITICAL" ? "danger" : a.severity === "WARN" ? "warning" : "info"}
              />
            </div>
            <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">{a.category}</p>
            <p className="mt-1 text-xs">{a.message}</p>
          </SurfaceCard>
        ))}
      </div>

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Riwayat Notifikasi Multi-Channel (PRD-F-15 &amp; PRD-F-16)</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Dedup cooldown 24 jam via craftelist-worker. Status tetap QUEUED bila kredensial FCM/SMTP/WA belum aktif di .env.
            </p>
          </div>
          <select
            aria-label="Filter Kanal Notifikasi"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
          >
            <option value="">Semua Kanal</option>
            <option value="FCM_PUSH">FCM_PUSH</option>
            <option value="EMAIL">EMAIL</option>
            <option value="WHATSAPP">WHATSAPP</option>
          </select>
        </div>

        {logsQ.isLoading ? <SkeletonBlock className="h-28 w-full" /> : null}
        {logsQ.isError ? <ErrorState message={logsQ.error.message} onRetry={() => void logsQ.refetch()} /> : null}
        {!logsQ.isLoading && !logsQ.isError && (logsQ.data?.data.length ?? 0) === 0 ? (
          <EmptyState title="Belum ada riwayat notifikasi" description="Log peringatan otomatis dan struk digital akan tercatat di sini." />
        ) : null}
        {(logsQ.data?.data.length ?? 0) > 0 ? (
          <CraftTable<LogRow>
            tableId="inventory-notification-logs"
            tier="enterprise"
            language="id"
            data={(logsQ.data?.data ?? []) as LogRow[]}
            columns={LOG_COLUMNS}
          />
        ) : null}
      </SurfaceCard>
    </div>
  );
}
