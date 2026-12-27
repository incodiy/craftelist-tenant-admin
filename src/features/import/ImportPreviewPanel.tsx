"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  AlertTriangle,
  CheckCircle2,
  DetailDrawer,
  DetailKeyValueGrid,
  Download,
  RowActions,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { ImportJobDto } from "@/lib/imports-api";
import {
  formatImportDateTime,
  getImportTypeMeta,
  labelImportStatus,
  toneForImportStatus,
} from "./import-config";

type PreviewRow = Record<string, unknown> & { id: string };

interface ImportPreviewPanelProps {
  job: ImportJobDto;
  isCommitting: boolean;
  onRequestCommit: () => void;
  onDownloadSource: (assetId: string) => void;
  onReset: () => void;
}

export function ImportPreviewPanel({
  job,
  isCommitting,
  onRequestCommit,
  onDownloadSource,
  onReset,
}: ImportPreviewPanelProps) {
  const meta = getImportTypeMeta(job.import_type);
  const [viewRow, setViewRow] = useState<PreviewRow | null>(null);
  const allHeaders = job.report.headers ?? [];
  const hasOverflowColumns = allHeaders.length > 7;
  const rows: PreviewRow[] = useMemo(
    () =>
      (job.report.preview_rows ?? []).map((r, idx) => ({
        ...r,
        id: `preview-${idx + 1}`,
      })),
    [job.report.preview_rows],
  );

  const columns: CraftTableProps<PreviewRow>["columns"] = useMemo(() => {
    const hdrs = job.report.headers ?? [];
    return hdrs.slice(0, 7).map((h) => ({
      key: h,
      label_id: h.replace(/_/g, " ").toUpperCase(),
      label_en: h.replace(/_/g, " ").toUpperCase(),
      sortable: false,
      render: (val: unknown) => (
        <span className="font-mono text-xs tabular-nums text-[var(--text)]">
          {String(val ?? "—") || "—"}
        </span>
      ),
    }));
  }, [job.report.headers]);

  const canCommit = job.status === "PREVIEW_READY" && job.error_rows === 0;

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[var(--text)]">
              3. Pratinjau &amp; Laporan Validasi — {meta.label}
            </h2>
            <StatusBadge
              label={labelImportStatus(job.status)}
              tone={toneForImportStatus(job.status, job.error_rows)}
              dot
            />
          </div>
          <p className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
            {formatImportDateTime(job.created_at)} · Pemisah: &quot;{job.report.delimiter ?? ","}&quot; ·
            Total {job.total_rows} · Valid {job.valid_rows} · Error {job.error_rows}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onDownloadSource(job.source_asset_id)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh File Asli
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)]"
          >
            Impor File Lain
          </button>
        </div>
      </div>

      {job.report.summary ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--success)]/35 bg-[var(--success-bg)]/60 px-4 py-3 text-xs text-[var(--success-fg)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Commit berhasil masuk database:{" "}
            <strong className="font-mono tabular-nums">{job.report.summary.created_count}</strong>{" "}
            dibuat ·{" "}
            <strong className="font-mono tabular-nums">{job.report.summary.updated_count}</strong>{" "}
            diperbarui ·{" "}
            <strong className="font-mono tabular-nums">{job.report.summary.skipped_count}</strong>{" "}
            dilewati.
          </span>
        </div>
      ) : null}

      {job.report.errors.length > 0 ? (
        <div className="space-y-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--danger-fg)]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {job.report.errors.length} Baris Perlu Diperbaiki Sebelum Commit
            </span>
            <Link
              href={meta.prereqHref}
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Periksa data referensi →
            </Link>
          </div>
          <ul className="max-h-56 space-y-1 overflow-y-auto text-xs text-[var(--danger-fg)]">
            {job.report.errors.map((err, i) => (
              <li key={`${err.row_number}-${i}`} className="font-mono tabular-nums">
                Baris {err.row_number}: {err.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {rows.length > 0 && columns.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-muted)]">
            Menampilkan hingga {rows.length} baris valid pertama untuk pengecekan sebelum commit:
          </p>
          <CraftTable<PreviewRow>
            tableId={`tenant-imports-preview-${job.import_type.toLowerCase()}`}
            tier="enterprise"
            language="id"
            data={rows}
            columns={columns}
            searchPlaceholder="Cari isi baris pratinjau..."
            emptyMessage="Tidak ada baris valid untuk ditampilkan."
            enableAuditDrawer={false}
            actions={
              hasOverflowColumns
                ? (row) => (
                    <RowActions
                      onView={() => setViewRow(row)}
                      viewLabel={`Lihat semua ${allHeaders.length} kolom`}
                    />
                  )
                : undefined
            }
          />
          {hasOverflowColumns ? (
            <p className="text-[11px] text-[var(--text-muted)]">
              Tabel menampilkan 7 dari {allHeaders.length} kolom CSV. Klik ikon mata pada baris untuk melihat seluruh kolom.
            </p>
          ) : null}
        </div>
      ) : null}

      <DetailDrawer
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        variant="modal"
        maxWidthClass="max-w-2xl"
        title={viewRow ? `Rincian Baris Pratinjau (${viewRow.id})` : "Rincian Baris"}
        subtitle={`Menampilkan seluruh ${allHeaders.length} kolom CSV sebelum commit.`}
        footer={<ActionButton variant="secondary" onClick={() => setViewRow(null)}>Tutup</ActionButton>}
      >
        {viewRow ? (
          <DetailKeyValueGrid
            items={allHeaders.map((h) => ({
              label: h.replace(/_/g, " ").toUpperCase(),
              value: viewRow[h] == null || String(viewRow[h]) === "" ? null : String(viewRow[h]),
              mono: true,
            }))}
          />
        ) : null}
      </DetailDrawer>

      {job.status === "PREVIEW_READY" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)]/70 pt-3">
          <p className="text-xs text-[var(--text-muted)]">
            {canCommit
              ? "Seluruh baris lolos validasi. Klik Commit untuk menulis data secara atomik ke database."
              : "Perbaiki seluruh baris error dan unggah ulang file agar tombol Commit aktif."}
          </p>
          <ActionButton
            type="button"
            disabled={!canCommit || isCommitting}
            onClick={onRequestCommit}
            className="min-h-10"
          >
            {isCommitting ? "Memproses Commit..." : "Commit ke Database"}
          </ActionButton>
        </div>
      ) : null}
    </section>
  );
}
