"use client";

import { useMemo } from "react";
import {
  CraftFileUploadZone,
  CraftMediaProvider,
} from "@craftelist/ui/media";
import {
  ActionButton,
  CraftSelect,
  Download,
  FileSpreadsheet,
  X,
} from "@craftelist/ui/primitives";
import type { ImportTypeSlug } from "@/lib/imports-api";
import {
  IMPORT_TYPE_LIST,
  validateCsvFileClient,
} from "./import-config";

const CSV_ALLOWED_MIMES = [
  "text/csv",
  "application/vnd.ms-excel",
  "text/plain",
];

export interface UploadedCsvFile {
  assetId: string;
  csvContent: string;
  fileName: string;
  sizeBytes: number;
}

interface ImportUploadStepProps {
  importType: ImportTypeSlug;
  onImportTypeChange: (next: ImportTypeSlug) => void;
  uploadedFile: UploadedCsvFile | null;
  onUploadFile: (file: File) => Promise<UploadedCsvFile>;
  onFileUploaded: (uploaded: UploadedCsvFile | null) => void;
  onUploadError: (message: string) => void;
  csvText: string;
  onCsvTextChange: (val: string) => void;
  usePasteMode: boolean;
  onTogglePasteMode: (next: boolean) => void;
  isBusy: boolean;
  isDownloadingTemplate: boolean;
  onDownloadTemplate: () => void;
  onSubmitValidate: () => void;
}

export function ImportUploadStep({
  importType,
  onImportTypeChange,
  uploadedFile,
  onUploadFile,
  onFileUploaded,
  onUploadError,
  csvText,
  onCsvTextChange,
  usePasteMode,
  onTogglePasteMode,
  isBusy,
  isDownloadingTemplate,
  onDownloadTemplate,
  onSubmitValidate,
}: ImportUploadStepProps) {
  const cavadiaConfig = useMemo(
    () => ({
      locale: "id" as const,
      maxFileSizeMB: 2,
      allowedMimeTypes: CSV_ALLOWED_MIMES,
      autoConvertToWebP: false,
      customLocales: {
        id: {
          dropzoneTitle: "Tarik file CSV ke sini atau klik untuk memilih",
          dropzoneSubtitle:
            "Mendukung pemisah koma (,) maupun titik koma (;) dari Excel Indonesia. Maks. 2 MB / 2.000 baris.",
          browseFiles: "Pilih File CSV",
          uploading: "Mengunggah ke penyimpanan privat...",
          uploadSuccess: "File CSV tersimpan di bucket privat.",
          uploadFailed: "Gagal mengunggah file CSV. Silakan coba lagi.",
        },
      },
      customUpload: async (file: File) => {
        const clientErr = validateCsvFileClient(file);
        if (clientErr) {
          onUploadError(clientErr);
          return { success: false, error: clientErr };
        }
        try {
          const uploaded = await onUploadFile(file);
          onFileUploaded(uploaded);
          return {
            success: true,
            item: {
              id: uploaded.assetId,
              url: "",
              title: uploaded.fileName,
              mimeType: "text/csv",
              sizeBytes: uploaded.sizeBytes,
            },
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Gagal mengunggah file CSV.";
          onUploadError(msg);
          return { success: false, error: msg };
        }
      },
    }),
    [onFileUploaded, onUploadError, onUploadFile],
  );

  const canValidate = usePasteMode ? csvText.trim().length > 0 : Boolean(uploadedFile);

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-[240px] flex-1">
          <CraftSelect
            id="import-type"
            label="1. Pilih Jenis Data yang Diimpor"
            value={importType}
            onChange={(val) => onImportTypeChange(val as ImportTypeSlug)}
            options={IMPORT_TYPE_LIST.map((t) => ({
              value: t.slug,
              label: t.label,
              description: t.description,
            }))}
          />
        </div>
        <button
          type="button"
          disabled={isDownloadingTemplate}
          onClick={onDownloadTemplate}
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:text-[var(--primary)] disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {isDownloadingTemplate ? "Mengunduh..." : "Unduh Templat CSV"}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/70 pt-3">
        <p className="text-xs font-semibold text-[var(--text)]">
          2. Unggah File CSV (UTF-8, maks. 2 MB)
        </p>
        <button
          type="button"
          onClick={() => onTogglePasteMode(!usePasteMode)}
          className="cursor-pointer text-xs font-semibold text-[var(--primary)] hover:underline"
        >
          {usePasteMode ? "Gunakan Unggah File" : "Atau Tempel Teks CSV"}
        </button>
      </div>

      {usePasteMode ? (
        <textarea
          rows={7}
          value={csvText}
          onChange={(e) => onCsvTextChange(e.target.value)}
          placeholder="Tempel isi file CSV di sini (baris pertama harus berisi nama kolom header sesuai templat)..."
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3 font-mono text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none"
        />
      ) : uploadedFile ? (
        <div
          data-media-visibility="private_assets"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--success)]/35 bg-[var(--success-bg)]/40 p-4"
        >
          <div className="flex min-w-0 items-center gap-3">
            <FileSpreadsheet className="h-7 w-7 shrink-0 text-[var(--success-fg)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--text)]">
                {uploadedFile.fileName}
              </p>
              <p className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                {(uploadedFile.sizeBytes / 1024).toFixed(1)} KB · Tersimpan di bucket privat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onFileUploaded(null)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]/50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Ganti File
          </button>
        </div>
      ) : (
        <div data-media-visibility="private_assets">
          <CraftMediaProvider config={cavadiaConfig}>
            <CraftFileUploadZone
              multiple={false}
              maxFileSizeMB={2}
              allowedMimeTypes={CSV_ALLOWED_MIMES}
            />
          </CraftMediaProvider>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-[var(--text-muted)]">
          File asli disimpan di bucket privat (akses terbatas tenant via signed URL ≤ 5 menit).
        </p>
        <ActionButton
          type="button"
          disabled={!canValidate || isBusy}
          onClick={onSubmitValidate}
          className="min-h-10"
        >
          {isBusy ? "Memvalidasi..." : "Validasi & Pratinjau"}
        </ActionButton>
      </div>
    </section>
  );
}
