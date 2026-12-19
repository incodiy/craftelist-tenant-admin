"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

interface ImportJobDto {
  id: string;
  import_type: string;
  status: string;
  report: {
    total_rows: number;
    valid_rows: number;
    error_rows: number;
    errors: { row_number: number; message: string }[];
  };
}

export function ImportWizard() {
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [importType, setImportType] = useState("inventory-items");
  const [csvContent, setCsvContent] = useState("code,name\nRM-01,Tepung Terigu\nRM-02,Gula Pasir");
  const [job, setJob] = useState<ImportJobDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previewMutation = useMutation({
    mutationFn: () =>
      tenantRequest<ImportJobDto>(
        `/imports/${importType}`,
        { method: "POST", body: JSON.stringify({ csv_content: csvContent }) },
        auth,
      ),
    onSuccess: (res) => {
      setError(null);
      setJob(res.data);
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Pratinjau gagal."),
  });

  const commitMutation = useMutation({
    mutationFn: (id: string) =>
      tenantRequest<ImportJobDto>(`/imports/${id}/commit`, { method: "POST" }, auth),
    onSuccess: (res) => {
      setError(null);
      setJob(res.data);
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Commit impor gagal."),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk menjalankan wizard impor CSV." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <ErrorState message={error} onRetry={() => setError(null)} /> : null}
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          previewMutation.mutate();
        }}
        className="space-y-3"
      >
        <select
          value={importType}
          onChange={(e) => setImportType(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
        >
          <option value="inventory-items">Bahan &amp; Kemasan (inventory-items)</option>
          <option value="products">Produk (products)</option>
          <option value="recipes">Resep (recipes)</option>
          <option value="opening-lots">Saldo Awal Lot (opening-lots)</option>
        </select>
        <textarea
          rows={6}
          value={csvContent}
          onChange={(e) => setCsvContent(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-subtle)] p-3 font-mono text-xs"
          placeholder="code,name&#10;RM-01,Tepung Terigu"
        />
        <ActionButton type="submit" disabled={previewMutation.isPending}>
          {previewMutation.isPending ? "Memvalidasi..." : "Validasi & Pratinjau"}
        </ActionButton>
      </form>

      {job ? (
        <SurfaceCard className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-mono text-xs">Job: {job.id}</p>
            <StatusBadge
              label={job.status}
              tone={job.status === "COMMITTED" ? "success" : job.report.error_rows > 0 ? "danger" : "info"}
            />
          </div>
          <p className="text-sm">
            Total: {job.report.total_rows} · Valid: {job.report.valid_rows} · Error: {job.report.error_rows}
          </p>
          {job.report.errors.map((err) => (
            <p key={err.row_number} className="text-xs text-[var(--status-danger)]">
              Baris {err.row_number}: {err.message}
            </p>
          ))}
          {job.status === "PREVIEW_READY" ? (
            <ActionButton
              disabled={job.report.error_rows > 0 || commitMutation.isPending}
              onClick={() => commitMutation.mutate(job.id)}
            >
              {commitMutation.isPending ? "Memproses..." : "Commit Impor"}
            </ActionButton>
          ) : null}
        </SurfaceCard>
      ) : null}
    </div>
  );
}
