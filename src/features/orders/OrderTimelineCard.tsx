"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorState, SkeletonBlock, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listNotificationLogs } from "@/lib/f6c-api";
import { formatOrderDateTime, humanizeLabel } from "./orderColumns";

const STATUS_TONE = {
  QUEUED: "warning" as const,
  SENT: "success" as const,
  FAILED: "danger" as const,
};

const EVENT_LABELS: Record<string, string> = {
  DIGITAL_RECEIPT: "Struk Digital",
  PO_CONFIRMED: "PO Dikonfirmasi",
  PO_IN_PRODUCTION: "PO Produksi",
  PO_READY: "PO Siap Ambil",
  PO_BALANCE_REMINDER: "Pengingat Piutang",
  ORDER_TTL_EXPIRED: "Batas Bayar Habis",
};

export function OrderTimelineCard({
  auth,
  orderId,
  timeZone,
}: {
  auth: TenantAuthOptions;
  orderId: string;
  timeZone?: string;
}) {
  const logsQuery = useQuery({
    queryKey: ["order-notif-logs", auth.tenantId, orderId],
    queryFn: () => listNotificationLogs(auth, { orderId, perPage: 20 }),
    enabled: Boolean(auth.token && auth.tenantId && orderId),
  });

  const logs = logsQuery.data?.data ?? [];

  return (
    <SurfaceCard className="space-y-3 p-4 print:hidden">
      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Riwayat Notifikasi Pesanan
      </h3>
      {logsQuery.isLoading ? (
        <SkeletonBlock className="h-20 w-full rounded-xl" />
      ) : logsQuery.isError ? (
        <ErrorState
          message={
            logsQuery.error instanceof Error
              ? logsQuery.error.message
              : "Gagal memuat riwayat notifikasi."
          }
          onRetry={() => void logsQuery.refetch()}
        />
      ) : logs.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          Belum ada notifikasi yang dicatat untuk pesanan ini.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border)] text-xs">
          {logs.map((log) => (
            <li key={log.id} className="flex items-start justify-between gap-2 py-2">
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold text-[var(--text)]">
                  {humanizeLabel(EVENT_LABELS, log.event_type)}{" "}
                  <span className="font-normal text-[var(--text-muted)]">· {log.channel}</span>
                </p>
                <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                  {log.recipient_masked} · {formatOrderDateTime(log.created_at, timeZone)}
                </p>
                {log.error_summary ? (
                  <p className="text-[10px] text-[var(--danger-fg)]">{log.error_summary}</p>
                ) : null}
              </div>
              <StatusBadge
                label={log.status === "SENT" ? "Terkirim" : log.status === "FAILED" ? "Gagal" : "Antrean"}
                tone={STATUS_TONE[log.status] ?? "neutral"}
                dot
              />
            </li>
          ))}
        </ul>
      )}
    </SurfaceCard>
  );
}
