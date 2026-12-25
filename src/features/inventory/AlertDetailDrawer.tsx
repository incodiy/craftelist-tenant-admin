"use client";

import {
  ActionButton,
  DetailDrawer,
  ItemThumbnail,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { InventoryAlertItemDto } from "@/lib/f4-api";
import type { NotificationLogRecord } from "@/lib/f6c-api";
import type { InventoryTabId } from "./InventoryHub";
import {
  ALERT_CATEGORY_LABEL,
  ALERT_SEVERITY_META,
  formatHumanDateTime,
  formatQty,
  humanizeNotifEvent,
} from "./inventory-labels";

const CHANNEL_LABELS: Record<string, string> = {
  FCM_PUSH: "Push Notifikasi",
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
};

const NOTIF_STATUS_META: Record<string, { label: string; tone: "success" | "danger" | "warning" }> = {
  SENT: { label: "Terkirim", tone: "success" },
  FAILED: { label: "Gagal", tone: "danger" },
  QUEUED: { label: "Dalam Antrean", tone: "warning" },
};

export function AlertDetailDrawer({
  alert,
  actionTarget,
  onClose,
  onNavigateTab,
}: {
  alert: InventoryAlertItemDto | null;
  actionTarget?: { tab: InventoryTabId; label: string };
  onClose: () => void;
  onNavigateTab?: (tab: InventoryTabId) => void;
}) {
  const sev = alert ? ALERT_SEVERITY_META[alert.severity] ?? { label: alert.severity, tone: "info" as const } : null;

  return (
    <DetailDrawer
      open={Boolean(alert)}
      onClose={onClose}
      title={alert ? alert.title : "Detail Peringatan"}
      subtitle={alert ? ALERT_CATEGORY_LABEL[alert.category] ?? alert.category : undefined}
      badge={sev ? <StatusBadge label={sev.label} tone={sev.tone} dot /> : null}
      maxWidthClass="max-w-lg"
      footer={
        <>
          {alert && actionTarget && onNavigateTab ? (
            <ActionButton
              type="button"
              onClick={() => {
                onClose();
                onNavigateTab(actionTarget.tab);
              }}
            >
              {actionTarget.label}
            </ActionButton>
          ) : null}
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        </>
      }
    >
      {alert ? (
        <div className="space-y-4 text-xs">
          <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4">
            <ItemThumbnail
              src={alert.image_url}
              alt={alert.item_name ?? alert.title}
              itemType={alert.item_type}
              size="lg"
            />
            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--text)]">{alert.item_name ?? alert.title}</p>
              {alert.sku_code ? (
                <p className="font-mono text-[var(--text-muted)]">SKU: {alert.sku_code}</p>
              ) : null}
              {alert.lot_code ? (
                <p className="font-mono text-[var(--primary)]">Lot: {alert.lot_code}</p>
              ) : null}
              {alert.outlet_name ? (
                <p className="text-[var(--text-muted)]">Outlet: {alert.outlet_name}</p>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3.5 space-y-2">
            <p className="font-semibold text-[var(--text)]">Rincian Peringatan</p>
            <p className="text-[var(--text-muted)] leading-relaxed">{alert.message}</p>
            {alert.current_qty ? (
              <p className="font-mono tabular-nums text-[var(--text)]">
                Saat ini: <strong>{formatQty(alert.current_qty, alert.base_unit_code)}</strong>
                {alert.threshold_qty ? ` · Batas: ${formatQty(alert.threshold_qty, alert.base_unit_code)}` : ""}
              </p>
            ) : null}
            {alert.expiry_date ? (
              <p className="text-[var(--text-muted)]">
                Tanggal Kedaluwarsa: <strong className="font-mono text-[var(--text)]">{alert.expiry_date}</strong>
              </p>
            ) : null}
          </div>

          {alert.recommended_action ? (
            <div className="rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/8 p-3.5">
              <p className="font-bold text-[var(--primary)]">Tindakan yang Disarankan</p>
              <p className="mt-1 text-[var(--text)]/90 leading-relaxed">{alert.recommended_action}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function NotificationDetailDrawer({
  log,
  onClose,
}: {
  log: NotificationLogRecord | null;
  onClose: () => void;
}) {
  const meta = log ? NOTIF_STATUS_META[log.status] ?? NOTIF_STATUS_META.QUEUED : null;

  return (
    <DetailDrawer
      open={Boolean(log)}
      onClose={onClose}
      title={log ? humanizeNotifEvent(log.event_type) : "Detail Notifikasi"}
      subtitle={log ? CHANNEL_LABELS[log.channel] ?? log.channel : undefined}
      badge={meta ? <StatusBadge label={meta.label} tone={meta.tone} dot /> : null}
      maxWidthClass="max-w-lg"
      footer={
        <ActionButton type="button" variant="secondary" onClick={onClose}>
          Tutup
        </ActionButton>
      }
    >
      {log ? (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3.5">
            <div>
              <p className="text-[var(--text-muted)]">Penerima</p>
              <p className="mt-0.5 font-mono font-semibold text-[var(--text)]">{log.recipient_masked}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Kanal Pengiriman</p>
              <p className="mt-0.5 font-semibold text-[var(--text)]">{CHANNEL_LABELS[log.channel] ?? log.channel}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Dicatat</p>
              <p className="mt-0.5 font-semibold text-[var(--text)]">{formatHumanDateTime(log.created_at)}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Terkirim</p>
              <p className="mt-0.5 font-semibold text-[var(--text)]">{formatHumanDateTime(log.sent_at)}</p>
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3.5">
            <p className="text-[var(--text-muted)]">Kode Anti-Duplikat (24 Jam)</p>
            <p className="mt-1 break-all font-mono text-[11px] text-[var(--text)]">{log.dedup_key ?? "-"}</p>
          </div>
          {log.error_summary ? (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 p-3.5">
              <p className="font-bold text-[var(--danger-fg)]">Keterangan Kendala</p>
              <p className="mt-1 text-[var(--text)]">{log.error_summary}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}
