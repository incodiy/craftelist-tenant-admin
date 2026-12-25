"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getInventoryAlerts, type InventoryAlertItemDto } from "@/lib/f4-api";
import { listNotificationLogs, type NotificationLogRecord } from "@/lib/f6c-api";
import type { InventoryTabId } from "./InventoryHub";
import {
  ALERT_CATEGORY_LABEL,
  ALERT_SEVERITY_META,
  formatHumanDateTime,
} from "./inventory-labels";

type LogRow = NotificationLogRecord & Record<string, unknown>;

const CHANNEL_LABELS: Record<string, string> = {
  FCM_PUSH: "Push Notifikasi",
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
};

const NOTIF_STATUS_LABELS: Record<string, string> = {
  SENT: "Terkirim",
  FAILED: "Gagal",
  QUEUED: "Dalam Antrean",
};

const ALERT_ACTION_TARGET: Partial<
  Record<InventoryAlertItemDto["category"], { tab: InventoryTabId; label: string }>
> = {
  LOW_STOCK: { tab: "purchases", label: "Beli Stok" },
  PO_MATERIAL_SHORTAGE: { tab: "purchases", label: "Beli Bahan" },
  EXPIRING_SOON: { tab: "lots", label: "Cek Lot" },
  EXPIRED_PENDING_WRITEOFF: { tab: "lots", label: "Write-Off" },
  OFFLINE_STOCK_CONFLICT: { tab: "lots", label: "Cek Konflik" },
};

const LOG_COLUMNS: CraftTableProps<LogRow>["columns"] = [
  {
    key: "channel",
    label_id: "Kanal",
    label_en: "Channel",
    render: (v) => (
      <span className="text-xs font-semibold text-[var(--text)]">
        {CHANNEL_LABELS[String(v ?? "")] ?? String(v ?? "-")}
      </span>
    ),
  },
  {
    key: "event_type",
    label_id: "Jenis Pesan",
    label_en: "Event",
    render: (v) => (
      <span className="text-xs text-[var(--text)]">
        {String(v ?? "-")
          .toLowerCase()
          .split("_")
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
          .join(" ")}
      </span>
    ),
  },
  {
    key: "recipient_masked",
    label_id: "Penerima",
    label_en: "Recipient",
    render: (v) => <span className="font-mono text-xs">{String(v ?? "-")}</span>,
  },
  {
    key: "status",
    label_id: "Status",
    label_en: "Status",
    render: (v) => {
      const key = String(v ?? "");
      return (
        <StatusBadge
          label={NOTIF_STATUS_LABELS[key] ?? "Dalam Antrean"}
          tone={key === "SENT" ? "success" : key === "FAILED" ? "danger" : "warning"}
          dot
        />
      );
    },
  },
  {
    key: "dedup_key",
    label_id: "Kode Unik (24j)",
    label_en: "Dedup Key",
    render: (v) => <span className="font-mono text-[11px] text-[var(--text-muted)]">{String(v ?? "-")}</span>,
  },
];

export function AlertsTab({
  auth,
  onNavigateTab,
}: {
  auth: TenantAuthOptions;
  onNavigateTab?: (tab: InventoryTabId) => void;
}) {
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Panel Peringatan Persediaan</h2>
          {alertsQ.data?.data.generated_at ? (
            <p className="text-xs text-[var(--text-muted)]">
              Diperbarui: {formatHumanDateTime(alertsQ.data.data.generated_at)}
            </p>
          ) : null}
        </div>
        <ActionButton
          variant="secondary"
          onClick={() => {
            void alertsQ.refetch();
            void logsQ.refetch();
          }}
        >
          Muat Ulang
        </ActionButton>
      </div>

      {alertsQ.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {alertsQ.isError ? <ErrorState message={alertsQ.error.message} onRetry={() => void alertsQ.refetch()} /> : null}
      {!alertsQ.isLoading && !alertsQ.isError && (alertsQ.data?.data.alerts.length ?? 0) === 0 ? (
        <EmptyState
          title="Semua persediaan aman"
          description="Tidak ada peringatan stok menipis, kedaluwarsa, kekurangan bahan PO, konflik offline, atau margin erosi."
        />
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {(alertsQ.data?.data.alerts ?? []).map((a, idx) => {
          const sev = ALERT_SEVERITY_META[a.severity] ?? { label: a.severity, tone: "info" as const };
          const catLabel = ALERT_CATEGORY_LABEL[a.category] ?? a.category;
          const action = ALERT_ACTION_TARGET[a.category];
          return (
            <SurfaceCard key={`${a.category}-${a.entity_id}-${idx}`} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--text)]">{a.title}</p>
                <StatusBadge label={sev.label} tone={sev.tone} dot />
              </div>
              <p className="text-xs font-medium text-[var(--text-muted)]">{catLabel}</p>
              <p className="text-xs text-[var(--text)]">{a.message}</p>
              {action && onNavigateTab ? (
                <button
                  type="button"
                  onClick={() => onNavigateTab(action.tab)}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  {action.label} →
                </button>
              ) : null}
            </SurfaceCard>
          );
        })}
      </div>

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text)]">Riwayat Notifikasi Multi-Channel</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Notifikasi otomatis berjeda 24 jam agar tidak duplikat. Tetap berstatus antrean bila kanal belum diaktifkan.
            </p>
          </div>
          <CraftSelect
            id="alert-channel-filter"
            value={channelFilter}
            onChange={setChannelFilter}
            className="w-44"
            options={[
              { value: "", label: "Semua Kanal" },
              { value: "FCM_PUSH", label: "Push Notifikasi" },
              { value: "EMAIL", label: "Email" },
              { value: "WHATSAPP", label: "WhatsApp" },
            ]}
          />
        </div>

        {logsQ.isLoading ? <SkeletonBlock className="h-28 w-full" /> : null}
        {logsQ.isError ? <ErrorState message={logsQ.error.message} onRetry={() => void logsQ.refetch()} /> : null}
        {!logsQ.isLoading && !logsQ.isError && (logsQ.data?.data.length ?? 0) === 0 ? (
          <EmptyState
            title="Belum ada riwayat notifikasi"
            description="Log peringatan otomatis dan struk digital akan tercatat di sini."
          />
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
