"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  AlertTriangle,
  ContextualGuideBanner,
  CraftSelect,
  EmptyState,
  ErrorState,
  ItemThumbnail,
  RowActions,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getInventoryAlerts, type InventoryAlertItemDto } from "@/lib/f4-api";
import { listNotificationLogs, type NotificationLogRecord } from "@/lib/f6c-api";
import { AlertDetailDrawer, NotificationDetailDrawer } from "./AlertDetailDrawer";
import type { InventoryTabId } from "./InventoryHub";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  ALERT_CATEGORY_LABEL,
  ALERT_SEVERITY_META,
  formatHumanDateTime,
  formatQty,
  humanizeNotifEvent,
} from "./inventory-labels";

type LogRow = NotificationLogRecord & Record<string, unknown>;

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

const ALERT_ACTION_TARGET: Partial<
  Record<InventoryAlertItemDto["category"], { tab?: InventoryTabId; href?: string; label: string }>
> = {
  LOW_STOCK: { href: "/inventory/purchases/create", label: "Beli Stok" },
  PO_MATERIAL_SHORTAGE: { href: "/inventory/purchases/create", label: "Beli Bahan" },
  EXPIRING_SOON: { tab: "lots", label: "Cek Lot" },
  EXPIRED_PENDING_WRITEOFF: { tab: "lots", label: "Write-Off" },
  OFFLINE_STOCK_CONFLICT: { tab: "lots", label: "Cek Konflik" },
  MARGIN_EROSION: { href: "/hpp-simulator?filter=eroded", label: "Cek Margin" },
};

const SEVERITY_ORDER: Record<string, number> = { CRITICAL: 0, WARN: 1, INFO: 2 };

export function AlertsTab({
  auth,
  onNavigateTab,
}: {
  auth: TenantAuthOptions;
  onNavigateTab?: (tab: InventoryTabId) => void;
}) {
  const router = useRouter();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [channelFilter, setChannelFilter] = useState("");
  const [alertFilter, setAlertFilter] = useState<string>("ALL");
  const [section, setSection] = useState<"alerts" | "logs">("alerts");
  const [selectedAlert, setSelectedAlert] = useState<InventoryAlertItemDto | null>(null);
  const [selectedLog, setSelectedLog] = useState<NotificationLogRecord | null>(null);

  const alertsQ = useQuery({
    queryKey: ["tenant", "inventory-alerts", auth.tenantId, activeOutletId ?? "all"],
    queryFn: () => getInventoryAlerts(auth, outletIdParam),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const logsQ = useQuery({
    queryKey: ["tenant", "notification-logs", auth.tenantId, channelFilter],
    queryFn: () => listNotificationLogs(auth, { channel: channelFilter || undefined, perPage: 25 }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const sortedAlerts = useMemo(() => {
    const raw = alertsQ.data?.data.alerts ?? [];
    return [...raw].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9));
  }, [alertsQ.data]);

  const totalRealCount = alertsQ.data?.data.total_real_count ?? sortedAlerts.length;
  const criticalCount =
    alertsQ.data?.data.critical_real_count ??
    sortedAlerts.filter((a) => a.severity === "CRITICAL").length;
  const warnCount =
    alertsQ.data?.data.warn_real_count ??
    sortedAlerts.filter((a) => a.severity === "WARN").length;
  const lowStockCount = sortedAlerts.filter((a) => a.category === "LOW_STOCK").length;
  const expCount = sortedAlerts.filter(
    (a) => a.category === "EXPIRING_SOON" || a.category === "EXPIRED_PENDING_WRITEOFF",
  ).length;
  const isTruncated = totalRealCount > sortedAlerts.length;

  const filteredAlerts = useMemo(() => {
    if (alertFilter === "ALL") return sortedAlerts;
    if (alertFilter === "CRITICAL") return sortedAlerts.filter((a) => a.severity === "CRITICAL");
    if (alertFilter === "EXPIRY") {
      return sortedAlerts.filter(
        (a) => a.category === "EXPIRING_SOON" || a.category === "EXPIRED_PENDING_WRITEOFF",
      );
    }
    return sortedAlerts.filter((a) => a.category === alertFilter);
  }, [sortedAlerts, alertFilter]);

  const logRows = (logsQ.data?.data ?? []) as LogRow[];
  const logFilterChips = useMemo(() => {
    const queued = logRows.filter((r) => r.status === "QUEUED").length;
    const sent = logRows.filter((r) => r.status === "SENT").length;
    const failed = logRows.filter((r) => r.status === "FAILED").length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: logRows.length, filterFn: () => true },
      ...(queued > 0
        ? [{ id: "QUEUED", label_id: "Dalam Antrean", label_en: "Queued", count: queued, filterFn: (r: LogRow) => r.status === "QUEUED" }]
        : []),
      ...(sent > 0
        ? [{ id: "SENT", label_id: "Terkirim", label_en: "Sent", count: sent, filterFn: (r: LogRow) => r.status === "SENT" }]
        : []),
      ...(failed > 0
        ? [{ id: "FAILED", label_id: "Gagal", label_en: "Failed", count: failed, filterFn: (r: LogRow) => r.status === "FAILED" }]
        : []),
    ];
  }, [logRows]);

  const logColumns: CraftTableProps<LogRow>["columns"] = [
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
      label_id: "Jenis Peringatan",
      label_en: "Event",
      render: (v) => <span className="text-xs font-medium text-[var(--text)]">{humanizeNotifEvent(String(v ?? ""))}</span>,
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
        const meta = NOTIF_STATUS_META[String(v ?? "")] ?? NOTIF_STATUS_META.QUEUED;
        return <StatusBadge label={meta.label} tone={meta.tone} dot />;
      },
    },
    {
      key: "created_at",
      label_id: "Waktu",
      label_en: "Time",
      render: (v) => <span className="text-xs text-[var(--text-muted)]">{formatHumanDateTime(String(v ?? ""))}</span>,
    },
  ];

  const chips = [
    { id: "ALL", label: `Semua (${sortedAlerts.length})` },
    { id: "CRITICAL", label: `Kritis (${criticalCount})` },
    { id: "LOW_STOCK", label: `Stok Menipis (${lowStockCount})` },
    { id: "EXPIRY", label: `Kedaluwarsa (${expCount})` },
  ];

  const filterFromCard = (next: string) => {
    setSection("alerts");
    setAlertFilter((prev) => (prev === next && next !== "ALL" ? "ALL" : next));
  };

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2">
            <StatCard
              compact
              label="Total Peringatan"
              value={totalRealCount}
              subtitle={isTruncated ? `Tampil ${sortedAlerts.length} prioritas teratas` : undefined}
              tone="neutral"
              active={section === "alerts" && alertFilter === "ALL"}
              onClick={() => filterFromCard("ALL")}
              loading={alertsQ.isLoading}
            />
            <StatCard
              compact
              label="Tindakan Kritis"
              value={criticalCount}
              tone={criticalCount > 0 ? "danger" : "success"}
              pulse={criticalCount > 0}
              active={section === "alerts" && alertFilter === "CRITICAL"}
              onClick={() => filterFromCard("CRITICAL")}
              loading={alertsQ.isLoading}
            />
            <StatCard
              compact
              label="Peringatan Dini"
              value={warnCount}
              tone={warnCount > 0 ? "warning" : "success"}
              active={section === "alerts" && alertFilter === "LOW_STOCK"}
              onClick={() => filterFromCard("LOW_STOCK")}
              loading={alertsQ.isLoading}
            />
            <StatCard
              compact
              label="Kedaluwarsa ≤7h"
              value={expCount}
              tone={expCount > 0 ? "warning" : "success"}
              active={section === "alerts" && alertFilter === "EXPIRY"}
              onClick={() => filterFromCard("EXPIRY")}
              loading={alertsQ.isLoading}
            />
          </div>

          <ContextualGuideBanner
            storageKey="alerts"
            title="Cara Membaca Peringatan Stok"
            summary="Merangkum stok menipis, lot mendekati/lewat kedaluwarsa, kekurangan bahan PO, konflik offline, dan margin tergerus."
            compact
            items={[
              { term: "Kritis (Merah)", description: "Wajib segera ditangani (contoh: lot kedaluwarsa masih tersisa)." },
              { term: "Peringatan (Kuning)", description: "Jadwalkan tindak lanjut (stok di bawah minimum atau exp ≤ 7 hari)." },
              { term: "Dalam Antrean", description: "Menunggu kanal WhatsApp/Email/Push diaktifkan admin." },
            ]}
          />
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-1"
          role="tablist"
          aria-label="Tampilan Peringatan"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === "alerts"}
            onClick={() => setSection("alerts")}
            className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              section === "alerts"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            }`}
          >
            Peringatan Aktif ({sortedAlerts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === "logs"}
            onClick={() => setSection("logs")}
            className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              section === "logs"
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            }`}
          >
            Riwayat Notifikasi ({logRows.length})
          </button>
        </div>

        {alertsQ.data?.data.generated_at ? (
          <p className="text-[11px] text-[var(--text-muted)]">
            Diperbarui: {formatHumanDateTime(alertsQ.data.data.generated_at)}
          </p>
        ) : null}
      </div>

      {section === "alerts" ? (
        <div key="alerts-panel" className="craft-tab-panel space-y-3" role="tabpanel">
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAlertFilter(c.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  alertFilter === c.id
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {alertsQ.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
          {alertsQ.isError ? <ErrorState message={alertsQ.error.message} onRetry={() => void alertsQ.refetch()} /> : null}
          {!alertsQ.isLoading && !alertsQ.isError && filteredAlerts.length === 0 ? (
            <EmptyState
              title="Semua aman pada kategori ini"
              description="Tidak ada peringatan aktif yang perlu ditindaklanjuti."
            />
          ) : null}

          <div className="grid gap-3 md:grid-cols-2">
            {filteredAlerts.map((a, idx) => {
              const sev = ALERT_SEVERITY_META[a.severity] ?? { label: a.severity, tone: "info" as const };
              const catLabel = ALERT_CATEGORY_LABEL[a.category] ?? a.category;
              const action = ALERT_ACTION_TARGET[a.category];
              const isCritical = a.severity === "CRITICAL";
              const pct =
                a.current_qty && a.threshold_qty && Number(a.threshold_qty) > 0
                  ? Math.min(100, Math.max(0, Math.round((Number(a.current_qty) / Number(a.threshold_qty)) * 100)))
                  : null;

              return (
                <button
                  key={`${a.category}-${a.entity_id}-${idx}`}
                  type="button"
                  onClick={() => setSelectedAlert(a)}
                  className={`group flex cursor-pointer flex-col gap-3 rounded-2xl border bg-[var(--surface)] p-4 text-left transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]/40 ${
                    isCritical
                      ? "border-[var(--danger)]/40 border-l-4 border-l-[var(--danger)]"
                      : "border-[var(--border)] border-l-4 border-l-[var(--warning)]"
                  }`}
                >
                  <div className="flex w-full items-start gap-3">
                    <ItemThumbnail
                      src={a.image_url}
                      alt={a.item_name ?? a.title}
                      itemType={a.item_type}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[var(--text)]">{a.title}</p>
                          <p className="text-[11px] font-medium text-[var(--text-muted)]">
                            {catLabel}
                            {a.sku_code ? ` · ${a.sku_code}` : ""}
                            {a.outlet_name ? ` · ${a.outlet_name}` : ""}
                          </p>
                        </div>
                        <StatusBadge label={sev.label} tone={sev.tone} dot />
                      </div>
                      <p className="mt-1.5 text-xs text-[var(--text)]/90">{a.message}</p>
                      {pct !== null ? (
                        <div className="mt-2 space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                            <div
                              className={`h-full rounded-full ${isCritical ? "bg-[var(--danger)]" : "bg-[var(--warning)]"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                            {formatQty(a.current_qty, a.base_unit_code)} / {formatQty(a.threshold_qty, a.base_unit_code)} ({pct}%)
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex w-full items-center justify-between border-t border-[var(--border)]/60 pt-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-[var(--text-muted)] group-hover:text-[var(--text)]">
                      <AlertTriangle className="h-3.5 w-3.5" /> Lihat detail &amp; saran
                    </span>
                    {action ? (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          if (action.href) {
                            const url =
                              (a.category === "LOW_STOCK" || a.category === "PO_MATERIAL_SHORTAGE") && a.entity_id
                                ? `${action.href}?item_id=${encodeURIComponent(a.entity_id)}`
                                : action.href;
                            router.push(url);
                          } else if (action.tab && onNavigateTab) {
                            onNavigateTab(action.tab);
                          }
                        }}
                        className="font-semibold text-[var(--primary)] hover:underline"
                      >
                        {action.label} →
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div key="logs-panel" className="craft-tab-panel" role="tabpanel">
          <SurfaceCard className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--text)]">Riwayat Notifikasi Multi-Channel</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Notifikasi otomatis berjeda 24 jam agar tidak duplikat. Klik baris untuk melihat rincian kendala/status.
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
            {!logsQ.isLoading && !logsQ.isError && logRows.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat notifikasi"
                description="Log peringatan otomatis dan struk digital akan tercatat di sini."
              />
            ) : null}
            {logRows.length > 0 ? (
              <CraftTable<LogRow>
                tableId="inventory-notification-logs"
                tier="enterprise"
                language="id"
                data={logRows}
                columns={logColumns}
                enableRowDuplicate={false}
                enableAuditDrawer={false}
                filterChips={logFilterChips}
                onRowClick={(row) => setSelectedLog(row)}
                onRefresh={() => void logsQ.refetch()}
                actions={(row) => (
                  <RowActions onView={() => setSelectedLog(row)} viewLabel="Lihat detail notifikasi" />
                )}
              />
            ) : null}
          </SurfaceCard>
        </div>
      )}

      <AlertDetailDrawer
        alert={selectedAlert}
        actionTarget={
          selectedAlert && ALERT_ACTION_TARGET[selectedAlert.category]?.tab
            ? {
                tab: ALERT_ACTION_TARGET[selectedAlert.category]!.tab!,
                label: ALERT_ACTION_TARGET[selectedAlert.category]!.label,
              }
            : undefined
        }
        onClose={() => setSelectedAlert(null)}
        onNavigateTab={onNavigateTab}
      />

      <NotificationDetailDrawer log={selectedLog} onClose={() => setSelectedLog(null)} />
    </InventoryTabLayout>
  );
}
