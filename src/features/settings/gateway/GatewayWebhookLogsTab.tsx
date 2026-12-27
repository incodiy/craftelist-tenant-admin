"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CraftTable } from "@craftelist/ui/table";
import {
  DetailDrawer,
  ErrorState,
  Eye,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { gatewayApi, type GatewayWebhookLogDto } from "./types";
import type { TenantAuthOptions } from "@/lib/api-client";

type LogRow = GatewayWebhookLogDto & Record<string, unknown>;

export function GatewayWebhookLogsTab({
  auth,
  tenantId,
}: {
  auth: TenantAuthOptions;
  tenantId: string;
}) {
  const [provider, setProvider] = useState("");
  const [direction, setDirection] = useState("");
  const [detail, setDetail] = useState<GatewayWebhookLogDto | null>(null);

  const logsQ = useQuery({
    queryKey: ["tenant", "gateway-logs", tenantId, provider, direction],
    queryFn: () =>
      gatewayApi.logs(auth, {
        page: 1,
        perPage: 100,
        provider: provider || undefined,
        direction: direction || undefined,
      }),
    enabled: Boolean(auth.token && tenantId),
  });

  const rows = (logsQ.data?.data ?? []) as LogRow[];

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">
            Riwayat Log Webhook &amp; Tes Koneksi (Append-Only, Masked)
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Seluruh callback masuk &amp; probe koneksi dicatat tanpa menyimpan secret mentah.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter provider log"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="min-h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
          >
            <option value="">Semua Provider</option>
            <option value="MIDTRANS">Midtrans</option>
            <option value="XENDIT">Xendit</option>
            <option value="ESPAY">Espay</option>
          </select>
          <select
            aria-label="Filter arah log"
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            className="min-h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
          >
            <option value="">Semua Arah</option>
            <option value="INBOUND">Webhook Masuk</option>
            <option value="TEST_PING">Tes Koneksi</option>
          </select>
        </div>
      </div>

      {logsQ.isError ? (
        <ErrorState message={logsQ.error.message} onRetry={() => void logsQ.refetch()} />
      ) : (
        <CraftTable<LogRow>
          tableId="tenant-gateway-logs-table"
          tier="enterprise"
          language="id"
          data={rows}
          isLoading={logsQ.isLoading}
          searchPlaceholder="Cari order, event, atau provider..."
          emptyMessage="Belum ada log gateway. Jalankan Tes Koneksi atau kirim callback webhook."
          enableExport
          exportFilename="craftelist-gateway-logs"
          enableColumnToggle
          onRefresh={() => void logsQ.refetch()}
          columns={[
            {
              key: "created_at",
              label_id: "Waktu",
              label_en: "Time",
              sortable: true,
              render: (_v, row) => (
                <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  {new Intl.DateTimeFormat("id-ID", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  }).format(new Date(row.created_at))}
                </span>
              ),
            },
            {
              key: "provider",
              label_id: "Provider / Env",
              label_en: "Provider",
              sortable: true,
              render: (_v, row) => (
                <span className="whitespace-nowrap text-xs">
                  <strong className="text-[var(--text)]">{row.provider}</strong>{" "}
                  <span className="text-[10px] text-[var(--text-muted)]">{row.environment}</span>
                </span>
              ),
            },
            {
              key: "event_type",
              label_id: "Event",
              label_en: "Event",
              render: (_v, row) => (
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge label={row.direction} tone={row.direction === "INBOUND" ? "info" : "neutral"} />
                  <span className="font-mono text-[11px] text-[var(--text)]">{row.event_type}</span>
                </div>
              ),
            },
            {
              key: "order_no",
              label_id: "Order",
              label_en: "Order",
              render: (_v, row) => (
                <span className="font-mono text-[11px] text-[var(--text)]">{row.order_no || "—"}</span>
              ),
            },
            {
              key: "http_status",
              label_id: "HTTP",
              label_en: "HTTP",
              sortable: true,
              render: (_v, row) => (
                <StatusBadge
                  label={String(row.http_status || "ERR")}
                  tone={row.http_status >= 200 && row.http_status < 300 ? "success" : "danger"}
                />
              ),
            },
            {
              key: "latency_ms",
              label_id: "Latency",
              label_en: "Latency",
              sortable: true,
              render: (_v, row) => (
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  {row.latency_ms != null ? `${row.latency_ms} ms` : "—"}
                </span>
              ),
            },
            {
              key: "signature_valid",
              label_id: "Signature",
              label_en: "Signature",
              render: (_v, row) =>
                row.signature_valid === null || row.signature_valid === undefined ? (
                  <span className="text-[var(--text-muted)]">—</span>
                ) : (
                  <StatusBadge
                    label={row.signature_valid ? "Valid" : "Invalid"}
                    tone={row.signature_valid ? "success" : "danger"}
                  />
                ),
            },
            {
              key: "id",
              label_id: "Aksi",
              label_en: "Actions",
              render: (_v, row) => (
                <button
                  type="button"
                  aria-label="Lihat detail payload"
                  onClick={() => setDetail(row)}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ),
            },
          ]}
        />
      )}

      <DetailDrawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        variant="modal"
        maxWidthClass="max-w-lg"
        title={detail ? `${detail.provider} · ${detail.event_type}` : "Detail Log"}
        subtitle={detail?.error_summary || "Payload termasking (zero secret leak)"}
      >
        {detail ? (
          <pre className="max-h-96 overflow-auto rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 font-mono text-[11px] text-[var(--text)]">
            {JSON.stringify(detail.payload_masked_json, null, 2)}
          </pre>
        ) : null}
      </DetailDrawer>
    </SurfaceCard>
  );
}
