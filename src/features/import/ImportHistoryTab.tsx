"use client";

import { useMemo } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  Download,
  ErrorState,
  RowActions,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { ImportJobListItemDto } from "@/lib/imports-api";
import {
  formatImportDateTime,
  getImportTypeMeta,
  labelImportStatus,
  toneForImportStatus,
} from "./import-config";

type HistoryRow = ImportJobListItemDto & Record<string, unknown>;

interface ImportHistoryTabProps {
  items: ImportJobListItemDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
  onViewJob: (id: string) => void;
  onDownloadSource: (assetId: string) => void;
  onRequestDelete: (item: ImportJobListItemDto) => void;
}

export function ImportHistoryTab({
  items,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onViewJob,
  onDownloadSource,
  onRequestDelete,
}: ImportHistoryTabProps) {
  const rows: HistoryRow[] = useMemo(() => items.map((i) => ({ ...i })), [items]);

  const columns: CraftTableProps<HistoryRow>["columns"] = useMemo(
    () => [
      {
        key: "created_at",
        label_id: "Waktu",
        label_en: "Timestamp",
        sortable: true,
        render: (v: unknown) => (
          <span className="font-mono text-xs tabular-nums text-[var(--text)]">
            {formatImportDateTime(String(v ?? ""))}
          </span>
        ),
      },
      {
        key: "import_type",
        label_id: "Jenis Data",
        label_en: "Data Type",
        sortable: true,
        render: (v: unknown) => (
          <span className="font-semibold text-[var(--text)]">
            {getImportTypeMeta(String(v ?? "")).label}
          </span>
        ),
      },
      {
        key: "status",
        label_id: "Status",
        label_en: "Status",
        sortable: true,
        render: (_v: unknown, r: HistoryRow) => (
          <StatusBadge
            label={labelImportStatus(r.status)}
            tone={toneForImportStatus(r.status, r.error_rows)}
            dot
          />
        ),
      },
      {
        key: "total_rows",
        label_id: "Baris (V/E)",
        label_en: "Rows (V/E)",
        sortable: true,
        render: (_v: unknown, r: HistoryRow) => (
          <span className="font-mono text-xs tabular-nums text-[var(--text)]">
            {r.total_rows} ({r.valid_rows} valid / {r.error_rows} error)
          </span>
        ),
      },
      {
        key: "summary",
        label_id: "Hasil DB",
        label_en: "DB Result",
        sortable: false,
        render: (_v: unknown, r: HistoryRow) =>
          r.summary ? (
            <span className="font-mono text-xs tabular-nums text-[var(--success-fg)]">
              +{r.summary.created_count} baru · {r.summary.updated_count} ubah
            </span>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">Belum di-commit</span>
          ),
      },
      {
        key: "id",
        label_id: "Aksi",
        label_en: "Actions",
        sortable: false,
        render: (_v: unknown, r: HistoryRow) => {
          const isCommitted = r.status === "COMMITTED";
          return (
            <RowActions
              onView={() => onViewJob(r.id)}
              viewLabel="Lihat detail & laporan validasi"
              onDelete={isCommitted ? undefined : () => onRequestDelete(r)}
              deleteLabel="Hapus draf impor"
              overflowItems={[
                {
                  id: "download-source",
                  label: "Unduh file CSV asli",
                  icon: <Download className="h-3.5 w-3.5" aria-hidden="true" />,
                  onSelect: () => onDownloadSource(r.source_asset_id),
                },
              ]}
            />
          );
        },
      },
    ],
    [onDownloadSource, onRequestDelete, onViewJob],
  );

  if (isLoading) {
    return (
      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <SkeletonBlock className="h-8 w-48" />
        <SkeletonBlock className="h-48 w-full" />
      </div>
    );
  }
  if (isError) {
    return <ErrorState message={errorMessage} onRetry={onRetry} />;
  }

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <CraftTable<HistoryRow>
        tableId="tenant-imports-history"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        searchPlaceholder="Cari riwayat impor..."
        emptyMessage="Belum ada riwayat impor CSV pada tenant ini."
        enableColumnToggle
        onRefresh={onRetry}
      />
    </div>
  );
}
