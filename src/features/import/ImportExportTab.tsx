"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActionButton,
  CraftSelect,
  Download,
  ErrorState,
  FileSpreadsheet,
  Info,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { exportCsvRoundTrip, type ImportTypeSlug } from "@/lib/imports-api";
import { IMPORT_TYPE_LIST } from "./import-config";

interface OutletOption {
  id: string;
  code: string;
  name: string;
}

interface ImportExportTabProps {
  auth: TenantAuthOptions;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}

export function ImportExportTab({ auth, onFeedback }: ImportExportTabProps) {
  const [downloadingSlug, setDownloadingSlug] = useState<ImportTypeSlug | null>(null);
  const [outletId, setOutletId] = useState<string>("");
  const [includeZeroStock, setIncludeZeroStock] = useState<boolean>(false);

  const outletsQuery = useQuery({
    queryKey: ["outlets-for-export", auth.tenantId],
    queryFn: () => tenantRequest<OutletOption[]>("/outlets?per_page=100", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const outletOptions = [
    { value: "", label: "Semua Outlet" },
    ...(outletsQuery.data?.data ?? []).map((o) => ({
      value: o.id,
      label: `${o.name} (${o.code})`,
    })),
  ];

  const handleExport = async (slug: ImportTypeSlug, label: string) => {
    setDownloadingSlug(slug);
    try {
      const params =
        slug === "opening-lots"
          ? {
              outletId: outletId || undefined,
              includeZeroStock,
            }
          : undefined;
      const { filename, blob, rowCount } = await exportCsvRoundTrip(slug, auth, params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      if (rowCount === 0) {
        onFeedback({
          kind: "success",
          text: `Data ${label} masih kosong — file header '${filename}' berhasil diunduh.`,
        });
      } else {
        onFeedback({
          kind: "success",
          text: `Berhasil mengekspor ${rowCount} baris ${label} ke '${filename}'.`,
        });
      }
    } catch (err) {
      onFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : `Gagal mengekspor ${label}.`,
      });
    } finally {
      setDownloadingSlug(null);
    }
  };

  return (
    <div className="space-y-4">
      {outletsQuery.isError ? (
        <ErrorState
          message={
            outletsQuery.error instanceof Error
              ? outletsQuery.error.message
              : "Gagal memuat daftar outlet untuk filter ekspor."
          }
          onRetry={() => void outletsQuery.refetch()}
        />
      ) : null}

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--text)]">
              Ekspor CSV Round-Trip (Server-Authoritative)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Header 100% simetris dengan templat impor. Format UTF-8 BOM siap Excel Indonesia dan
              tersanitasi dari formula injection (CWE-1236).
            </p>
          </div>
          <StatusBadge label="UTF-8 BOM · CWE-1236" tone="success" dot />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {IMPORT_TYPE_LIST.map((item) => {
            const isLot = item.slug === "opening-lots";
            const busy = downloadingSlug === item.slug;
            return (
              <div
                key={item.slug}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text)]">
                      <FileSpreadsheet className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                      {item.label}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {item.requiredColumns.length + item.optionalColumns.length} kolom
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{item.description}</p>

                  {isLot ? (
                    <div className="space-y-2.5 pt-2 border-t border-[var(--border)]/60">
                      <CraftSelect
                        id="export-lot-outlet"
                        label="Filter Outlet"
                        value={outletId}
                        onChange={setOutletId}
                        options={outletOptions}
                      />
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
                        <input
                          type="checkbox"
                          checked={includeZeroStock}
                          onChange={(e) => setIncludeZeroStock(e.target.checked)}
                          className="h-4 w-4 rounded border-[var(--border)] accent-[var(--primary)]"
                        />
                        <span>Sertakan lot bersisa stok 0</span>
                      </label>
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Bisa diimpor ulang langsung
                  </span>
                  <ActionButton
                    type="button"
                    disabled={downloadingSlug !== null}
                    onClick={() => void handleExport(item.slug, item.label)}
                    className="min-h-9"
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    {busy ? "Menyiapkan..." : "Unduh CSV"}
                  </ActionButton>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--info-fg)]" aria-hidden="true" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-[var(--text)]">
              Tahap 2: Ekspor Laporan Operasional &amp; Keuangan (PDF / Excel)
            </p>
            <p className="text-[var(--text-muted)]">
              Ekspor asinkron untuk 5 laporan resmi (Rekap Penjualan &amp; PO, HPP per Batch, Mutasi
              FEFO, Laporan Shift Kasir, serta Laba Rugi Dual-Costing) dijadwalkan pada{" "}
              <span className="font-semibold text-[var(--text)]">PRD-F-26</span> melalui antrean
              pekerja latar belakang dan penyimpanan privat (signed URL ≤ 5 menit).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
