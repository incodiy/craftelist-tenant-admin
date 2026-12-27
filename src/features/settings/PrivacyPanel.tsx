"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  DetailDrawer,
  Download,
  EmptyState,
  ErrorState,
  ShieldCheck,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  SurfaceCard,
  Trash2,
  XCircle,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { buildTenantHeaders, tenantRequest } from "@/lib/api-client";
import { readApiBaseUrl } from "@/lib/env";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  canCancelPrivacyRequest,
  canDownloadPrivacyExport,
  formatPrivacyDateTime,
  formatShortTicketId,
  getControllerScopeLabel,
  getRequestStatusMeta,
  getRequestTypeLabel,
  getSourceChannelLabel,
} from "./privacy-config";

interface PrivacyTicket {
  id: string;
  request_type: string;
  source_channel: string;
  status: string;
  reason?: string | null;
  export_asset_id?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface PrivacyConsent {
  id: string;
  tenant_id?: string | null;
  controller_scope: string;
  policy_version: string;
  consented_at: string;
}

type TicketRow = PrivacyTicket & Record<string, unknown>;
type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function PrivacyPanel() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [confirmCancel, setConfirmCancel] = useState<PrivacyTicket | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const requestsQuery = useQuery({
    queryKey: ["auth", "privacy-requests", accessToken],
    queryFn: () =>
      tenantRequest<PrivacyTicket[]>("/auth/me/privacy-requests?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(accessToken),
  });
  const consentsQuery = useQuery({
    queryKey: ["auth", "privacy-consents", accessToken],
    queryFn: () =>
      tenantRequest<PrivacyConsent[]>("/auth/me/privacy-consents", { method: "GET" }, auth),
    enabled: Boolean(accessToken),
  });

  const exportMutation = useMutation({
    mutationFn: () =>
      tenantRequest<PrivacyTicket>(
        "/auth/me/export",
        { method: "POST", body: JSON.stringify({ source_channel: "WEB" }) },
        auth,
      ),
    onSuccess: (res) => {
      setFeedback({
        kind: "success",
        text: res.message || "Permintaan ekspor data UU PDP telah dicatat.",
      });
      void qc.invalidateQueries({ queryKey: ["auth", "privacy-requests"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengajukan ekspor data.",
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      tenantRequest<PrivacyTicket>(
        "/auth/me/delete-request",
        {
          method: "POST",
          body: JSON.stringify({
            source_channel: "WEB",
            ...(deleteReason.trim() ? { reason: deleteReason.trim() } : {}),
          }),
        },
        auth,
      ),
    onSuccess: (res) => {
      setConfirmDelete(false);
      setDeleteModalOpen(false);
      setDeleteReason("");
      setFeedback({
        kind: "success",
        text: res.message || "Permintaan penghapusan akun UU PDP telah dicatat.",
      });
      void qc.invalidateQueries({ queryKey: ["auth", "privacy-requests"] });
    },
    onError: (err) => {
      setConfirmDelete(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengajukan penghapusan akun.",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      tenantRequest<PrivacyTicket>(`/auth/me/privacy-requests/${id}`, { method: "DELETE" }, auth),
    onSuccess: () => {
      setConfirmCancel(null);
      setFeedback({ kind: "success", text: "Permintaan privasi berhasil dibatalkan." });
      void qc.invalidateQueries({ queryKey: ["auth", "privacy-requests"] });
    },
    onError: (err) => {
      setConfirmCancel(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membatalkan permintaan.",
      });
    },
  });

  const handleDownload = async (ticket: PrivacyTicket) => {
    setFeedback(null);
    setDownloadingId(ticket.id);
    try {
      const base = readApiBaseUrl().replace(/\/+$/, "");
      const res = await fetch(`${base}/api/v1/auth/me/privacy-requests/${ticket.id}/download`, {
        method: "GET",
        headers: buildTenantHeaders(activeTenantId, accessToken),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Gagal mengunduh data (HTTP ${res.status}).`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `privacy-export-${ticket.id.slice(0, 8)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback({ kind: "success", text: "Snapshot data pribadi JSON berhasil diunduh." });
      void qc.invalidateQueries({ queryKey: ["auth", "privacy-requests"] });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengunduh snapshot data pribadi.",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  if (!accessToken) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi belum aktif"
          description="Masuk terlebih dahulu untuk mengelola hak data pribadi (UU PDP)."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const tickets = requestsQuery.data?.data ?? [];
  const consents = consentsQuery.data?.data ?? [];
  const pendingCount = tickets.filter((t) => t.status === "PENDING" || t.status === "PROCESSING").length;

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text)]">Privasi &amp; Data (UU PDP)</h1>
            <StatusBadge label="UU PDP Ready" tone="success" dot />
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Tinjau bukti persetujuan, unduh salinan data pribadi JSON, atau ajukan penghapusan akun mandiri.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={deleteMutation.isPending}
            onClick={() => setDeleteModalOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--danger)]/50 bg-[var(--danger-bg)]/40 px-4 text-xs font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]/70 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            Ajukan Hapus Akun
          </button>
          <ActionButton
            disabled={exportMutation.isPending}
            onClick={() => exportMutation.mutate()}
            className="min-h-10"
          >
            <Download className="mr-1.5 h-4 w-4" />
            {exportMutation.isPending ? "Membuat Tiket..." : "Minta Ekspor Data"}
          </ActionButton>
        </div>
      </header>

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Bukti Persetujuan" value={consents.length} tone="success" loading={consentsQuery.isLoading} />
              <StatCard label="Permintaan Aktif" value={pendingCount} tone="warning" loading={requestsQuery.isLoading} />
              <StatCard label="Total Riwayat Tiket" value={tickets.length} tone="neutral" loading={requestsQuery.isLoading} />
            </div>

            <ContextualGuideBanner
              storageKey="tenant-privacy-uupdp"
              compact
              defaultOpen
              title="Pemisahan Peran UU PDP (Dual-Role Controller)"
              summary="Craftelist menjadi Data Controller untuk akun global pengguna, sedangkan setiap bakery menjadi Data Controller untuk data operasional pesanan, resep, dan pelanggan."
              items={[
                { term: "Ekspor Data Pribadi", description: "Snapshot JSON hanya memuat profil & persetujuan milik Anda sendiri (tanpa password hash atau kredensial rahasia)." },
                { term: "Penghapusan Akun", description: "Anonimisasi PII menjaga integritas histori transaksi & laporan keuangan tetap utuh (append-only)." },
              ]}
            />
          </>
        }
      >

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)]/40 text-[var(--success-fg)]"
            }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="space-y-3">
        <h2 className="text-base font-bold text-[var(--text)]">Riwayat Permintaan Data (UU PDP)</h2>
        {requestsQuery.isError ? (
          <ErrorState message={requestsQuery.error.message} onRetry={() => void requestsQuery.refetch()} />
        ) : null}
        <CraftTable<TicketRow>
          tableId="tenant-privacy-requests-table"
          tier="enterprise"
          language="id"
          data={tickets as TicketRow[]}
          isLoading={requestsQuery.isLoading}
          searchPlaceholder="Cari ID tiket, jenis, atau status..."
          emptyMessage="Belum ada permintaan ekspor atau penghapusan data."
          enableColumnToggle
          onRefresh={() => void requestsQuery.refetch()}
          columns={[
            {
              key: "id",
              label_id: "ID Tiket",
              label_en: "Ticket ID",
              render: (v) => <span className="font-mono text-xs text-[var(--text)]">{formatShortTicketId(String(v))}</span>,
            },
            {
              key: "request_type",
              label_id: "Jenis Permintaan",
              label_en: "Type",
              sortable: true,
              filterType: "select",
              render: (v, row) => (
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[var(--text)]">{getRequestTypeLabel(String(v))}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {getSourceChannelLabel(row.source_channel)}
                    {row.reason ? ` · ${row.reason}` : ""}
                  </p>
                </div>
              ),
            },
            {
              key: "status",
              label_id: "Status",
              label_en: "Status",
              sortable: true,
              filterType: "select",
              render: (v) => {
                const meta = getRequestStatusMeta(String(v));
                return <StatusBadge label={meta.label} tone={meta.tone} dot />;
              },
            },
            {
              key: "created_at",
              label_id: "Diajukan",
              label_en: "Submitted",
              sortable: true,
              render: (v) => <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">{formatPrivacyDateTime(String(v))}</span>,
            },
          ]}
          actions={(row) => (
            <div className="flex items-center justify-end gap-1.5">
              {canDownloadPrivacyExport(row.request_type, row.status) ? (
                <button
                  type="button"
                  disabled={downloadingId === row.id}
                  onClick={() => void handleDownload(row)}
                  aria-label="Unduh snapshot JSON"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloadingId === row.id ? "..." : "Unduh"}
                </button>
              ) : null}
              {canCancelPrivacyRequest(row.status) ? (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(row)}
                  aria-label="Batalkan permintaan"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--danger)]/40 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]/40"
                >
                  <XCircle className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          )}
        />
      </div>

      <SurfaceCard className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--success-fg)]" />
          <h2 className="text-base font-bold text-[var(--text)]">Bukti Persetujuan Privasi</h2>
        </div>
        {consentsQuery.isLoading ? (
          <SkeletonBlock className="h-16 w-full rounded-xl" />
        ) : consentsQuery.isError ? (
          <ErrorState message={consentsQuery.error.message} onRetry={() => void consentsQuery.refetch()} />
        ) : consents.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Belum ada catatan persetujuan kebijakan privasi.</p>
        ) : (
          <div className="divide-y divide-[var(--border)]/70 rounded-xl border border-[var(--border)]">
            {consents.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[var(--text)]">{getControllerScopeLabel(c.controller_scope)}</p>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">Versi Kebijakan: v{c.policy_version}</p>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  {formatPrivacyDateTime(c.consented_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
      </SplitSidebarLayout>

      <DetailDrawer
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        variant="modal"
        maxWidthClass="max-w-md"
        title="Ajukan Penghapusan Akun"
        subtitle="Anonimisasi PII akun mandiri sesuai hak UU PDP."
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-muted)]">
            Tiket berstatus Menunggu tetap dapat dibatalkan kapan saja sebelum diproses.
          </p>
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
            <span>Alasan (opsional)</span>
            <textarea
              id="privacy-delete-reason"
              rows={3}
              maxLength={500}
              placeholder="Ceritakan alasan Anda jika berkenan..."
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-normal text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <ActionButton type="button" variant="secondary" onClick={() => setDeleteModalOpen(false)}>
              Batal
            </ActionButton>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => {
                setDeleteModalOpen(false);
                setConfirmDelete(true);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--danger)]/50 bg-[var(--danger-bg)]/60 px-4 text-xs font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Lanjutkan
            </button>
          </div>
        </div>
      </DetailDrawer>

      <ConfirmDialog
        open={confirmDelete}
        title="Ajukan Penghapusan Akun?"
        description="Sesuai UU PDP, permintaan penghapusan akan dicatat. Anda tetap dapat membatalkannya selama masih berstatus Menunggu."
        confirmLabel={deleteMutation.isPending ? "Mengajukan..." : "Ajukan Hapus"}
        danger
        loading={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        title="Batalkan Permintaan Privasi?"
        description="Tiket ini akan ditandai sebagai Dibatalkan dan tidak akan diproses."
        confirmLabel={cancelMutation.isPending ? "Membatalkan..." : "Batalkan Tiket"}
        onCancel={() => setConfirmCancel(null)}
        onConfirm={() => {
          if (confirmCancel) cancelMutation.mutate(confirmCancel.id);
        }}
      />
    </section>
  );
}
