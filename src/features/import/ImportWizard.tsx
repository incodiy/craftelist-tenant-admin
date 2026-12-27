"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSlidingTabs,
  EmptyState,
  FeedbackBanner,
  SectionCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { BranchDataSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { StickyFormLayout } from "@/components/StickyFormLayout";
import {
  commitImportJob,
  createImportPreview,
  deleteImportJob,
  downloadImportTemplateCsv,
  getImportJob,
  getPrivateAssetSignedUrl,
  listImportJobs,
  uploadPrivateCsvToStorage,
  type ImportJobDto,
  type ImportJobListItemDto,
  type ImportTypeSlug,
} from "@/lib/imports-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { canRunImports, getImportTypeMeta, parseImportHubTab, type ImportHubTab } from "./import-config";
import { ImportExportTab } from "./ImportExportTab";
import { ImportHistoryTab } from "./ImportHistoryTab";
import { ImportPreviewPanel } from "./ImportPreviewPanel";
import { ImportUploadStep, type UploadedCsvFile } from "./ImportUploadStep";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function ImportWizard() {
  const qc = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const isAllowed = !activeRole || canRunImports(activeRole);

  const [tab, setTab] = useState<ImportHubTab>(() => parseImportHubTab(searchParams.get("tab")));
  useEffect(() => {
    const raw = searchParams.get("tab");
    if (raw === "export") {
      router.replace("/reports/exports");
      return;
    }
    const q = parseImportHubTab(raw);
    setTab(q);
  }, [searchParams, router]);

  const handleSelectTab = (next: string) => {
    if (next === "export") {
      router.push("/reports/exports");
      return;
    }
    const parsed = parseImportHubTab(next);
    setTab(parsed);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", parsed);
    router.replace(`/onboarding/import?${params.toString()}`, { scroll: false });
  };
  const [importType, setImportType] = useState<ImportTypeSlug>("inventory-items");
  const [uploadedFile, setUploadedFile] = useState<UploadedCsvFile | null>(null);
  const [usePasteMode, setUsePasteMode] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [activeJob, setActiveJob] = useState<ImportJobDto | null>(null);
  const [commitTarget, setCommitTarget] = useState<ImportJobDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ImportJobListItemDto | null>(null);
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const historyQuery = useQuery({
    queryKey: ["imports", activeTenantId],
    queryFn: () => listImportJobs(auth, { page: 1, perPage: 50 }),
    enabled: Boolean(accessToken && activeTenantId && isAllowed),
  });

  const validateMutation = useMutation({
    mutationFn: async () => {
      if (usePasteMode) {
        return createImportPreview(importType, { csv_content: csvText }, auth);
      }
      if (!uploadedFile) throw new Error("Unggah file CSV terlebih dahulu.");
      return createImportPreview(
        importType,
        { csv_content: uploadedFile.csvContent, source_asset_id: uploadedFile.assetId },
        auth,
      );
    },
    onSuccess: (res) => {
      setActiveJob(res.data);
      setFeedback({
        kind: res.data.error_rows > 0 ? "error" : "success",
        text:
          res.data.error_rows > 0
            ? `Validasi selesai dengan ${res.data.error_rows} baris error. Periksa detail di bawah.`
            : `${res.data.valid_rows} baris lolos validasi dan siap di-commit ke database.`,
      });
      void qc.invalidateQueries({ queryKey: ["imports", activeTenantId] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memvalidasi file impor.",
      }),
  });

  const commitMutation = useMutation({
    mutationFn: (id: string) => commitImportJob(id, auth),
    onSuccess: (res) => {
      setActiveJob(res.data);
      setCommitTarget(null);
      const sum = res.data.report.summary;
      setFeedback({
        kind: "success",
        text: sum
          ? `Impor selesai: ${sum.created_count} dibuat, ${sum.updated_count} diperbarui.`
          : "Import job berhasil di-commit.",
      });
      void qc.invalidateQueries({ queryKey: ["imports", activeTenantId] });
      void qc.invalidateQueries({ queryKey: ["catalog"] });
      void qc.invalidateQueries({ queryKey: ["inventory-items"] });
      void qc.invalidateQueries({ queryKey: ["recipes"] });
      void qc.invalidateQueries({ queryKey: ["inventory-lots"] });
    },
    onError: (err) => {
      setCommitTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Commit impor gagal.",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteImportJob(id, auth),
    onSuccess: (_, id) => {
      if (activeJob?.id === id) setActiveJob(null);
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Draf import job berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["imports", activeTenantId] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus draf impor.",
      });
    },
  });

  const handleDownloadTemplate = async () => {
    setDownloadingTpl(true);
    try {
      const { filename, blob } = await downloadImportTemplateCsv(importType, auth);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback({ kind: "success", text: `Templat '${filename}' berhasil diunduh.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengunduh templat CSV.",
      });
    } finally {
      setDownloadingTpl(false);
    }
  };

  const handleDownloadSource = async (assetId: string) => {
    try {
      const res = await getPrivateAssetSignedUrl(assetId, auth);
      window.open(res.data.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membuat tautan unduhan privat.",
      });
    }
  };

  const handleViewJob = async (id: string) => {
    try {
      const res = await getImportJob(id, auth);
      setActiveJob(res.data);
      setTab("wizard");
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memuat detail import job.",
      });
    }
  };

  if (!accessToken || !activeTenantId) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk menjalankan wizard impor CSV."
        />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold text-[var(--primary)] hover:underline">
          Buka Halaman Login
        </Link>
      </div>
    );
  }

  if (!isAllowed) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <EmptyState
          title="Akses terbatas"
          description="Fitur impor data massal hanya dapat dijalankan oleh peran Pemilik atau Admin Outlet."
        />
      </div>
    );
  }

  const meta = getImportTypeMeta(activeJob?.import_type ?? importType);
  const historyItems = historyQuery.data?.data ?? [];
  const committedCount = historyItems.filter((i) => i.status === "COMMITTED").length;

  return (
    <section className="space-y-5">
      <PageHeader
        title="Impor Data Massal (CSV)"
        subtitle="Unggah file CSV tervalidasi untuk bahan baku, produk, resep BOM, dan saldo awal lot FEFO."
      />

      <BranchDataSubNav />

      <CraftSlidingTabs
        tabs={[
          { id: "wizard", label: "Wizard Impor" },
          { id: "history", label: "Riwayat Impor" },
          { id: "export", label: "Ekspor Data" },
        ]}
        activeId={tab}
        onChange={handleSelectTab}
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <StickyFormLayout
        sidebar={
          <>
            <SurfaceCard className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-3">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                  Ringkasan Impor Data
                </h2>
                <StatusBadge label={meta.label} tone="info" />
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Total Job Impor</dt>
                  <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                    {historyItems.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Berhasil Diimpor</dt>
                  <dd className="font-mono font-bold tabular-nums text-[var(--success-fg)]">
                    {committedCount}
                  </dd>
                </div>
              </dl>
            </SurfaceCard>

            <ContextualGuideBanner
              compact
              storageKey={`imports-${meta.slug}`}
              title={`Kolom Wajib: ${meta.label}`}
              summary={meta.prereqNote}
              items={[
                {
                  term: "Kolom Wajib",
                  description: meta.requiredColumns.join(", "),
                },
                ...(meta.optionalColumns.length > 0
                  ? [
                      {
                        term: "Kolom Opsional",
                        description: meta.optionalColumns.join(", "),
                      },
                    ]
                  : []),
                {
                  term: "Pengguna Excel",
                  description: "Gunakan 'Save As -> CSV UTF-8'. Pemisah koma (,) dan titik koma (;) didukung otomatis.",
                },
              ]}
            />
          </>
        }
      >
        {tab === "wizard" ? (
          <div className="space-y-4">
            <ImportUploadStep
              importType={importType}
              onImportTypeChange={(next) => {
                setImportType(next);
                setActiveJob(null);
              }}
              uploadedFile={uploadedFile}
              onUploadFile={async (file) => {
                const res = await uploadPrivateCsvToStorage(file, auth);
                return {
                  assetId: res.assetId,
                  csvContent: res.csvContent,
                  fileName: file.name,
                  sizeBytes: file.size,
                };
              }}
              onFileUploaded={(next) => {
                setUploadedFile(next);
                if (next) setFeedback({ kind: "success", text: `File '${next.fileName}' siap divalidasi.` });
              }}
              onUploadError={(msg) => setFeedback({ kind: "error", text: msg })}
              csvText={csvText}
              onCsvTextChange={setCsvText}
              usePasteMode={usePasteMode}
              onTogglePasteMode={setUsePasteMode}
              isBusy={validateMutation.isPending}
              isDownloadingTemplate={downloadingTpl}
              onDownloadTemplate={() => void handleDownloadTemplate()}
              onSubmitValidate={() => validateMutation.mutate()}
            />

            {activeJob ? (
              <ImportPreviewPanel
                job={activeJob}
                isCommitting={commitMutation.isPending}
                onRequestCommit={() => setCommitTarget(activeJob)}
                onDownloadSource={(assetId) => void handleDownloadSource(assetId)}
                onReset={() => {
                  setActiveJob(null);
                  setUploadedFile(null);
                  setCsvText("");
                }}
              />
            ) : null}
          </div>
        ) : tab === "history" ? (
          <SectionCard
            title="Riwayat Job Impor CSV"
            subtitle="Seluruh proses validasi & commit massal tercatat pada audit log."
            aside={<StatusBadge label={`${historyItems.length} Job`} tone="neutral" />}
          >
            <ImportHistoryTab
              items={historyItems}
              isLoading={historyQuery.isLoading}
              isError={historyQuery.isError}
              errorMessage={
                historyQuery.error instanceof Error
                  ? historyQuery.error.message
                  : "Gagal memuat riwayat impor."
              }
              onRetry={() => void historyQuery.refetch()}
              onViewJob={(id) => void handleViewJob(id)}
              onDownloadSource={(assetId) => void handleDownloadSource(assetId)}
              onRequestDelete={setDeleteTarget}
            />
          </SectionCard>
        ) : (
          <ImportExportTab auth={auth} role={activeRole} onFeedback={setFeedback} />
        )}
      </StickyFormLayout>

      <ConfirmDialog
        open={Boolean(commitTarget)}
        title="Konfirmasi Commit Impor Massal"
        description={
          commitTarget
            ? `Sebanyak ${commitTarget.valid_rows} baris ${getImportTypeMeta(commitTarget.import_type).label} akan ditulis secara atomik ke database. Lanjutkan?`
            : ""
        }
        confirmLabel="Ya, Commit Sekarang"
        cancelLabel="Batal"
        onConfirm={() => {
          if (commitTarget) commitMutation.mutate(commitTarget.id);
        }}
        onCancel={() => setCommitTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Draf Impor?"
        description="Draf atau job gagal validasi ini akan dihapus dari daftar riwayat aktif."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        danger
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
