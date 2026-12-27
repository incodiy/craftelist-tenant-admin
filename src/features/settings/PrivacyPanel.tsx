"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  DetailDrawer,
  Download,
  EmptyState,
  ErrorState,
  FileText,
  ShieldCheck,
  StatusBadge,
  SurfaceCard,
  Trash2,
  XCircle,
} from "@craftelist/ui/primitives";
import { buildTenantHeaders, tenantRequest } from "@/lib/api-client";
import { readApiBaseUrl } from "@/lib/env";
import { useTenantContextStore } from "@/stores/tenant-context";
import { PrivacyConsentsCard, type PrivacyConsent } from "./PrivacyConsentsCard";
import {
  SettingsFeedbackBanner,
  SettingsSubNav,
  type SettingsFeedbackState,
} from "./SettingsSubNav";
import {
  canCancelPrivacyRequest,
  canDownloadPrivacyExport,
  formatPrivacyDateTime,
  formatShortTicketId,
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

type TicketRow = PrivacyTicket & Record<string, unknown>;

export function PrivacyPanel() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [subTab, setSubTab] = useState<"requests" | "consents">("requests");
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [confirmCancel, setConfirmCancel] = useState<PrivacyTicket | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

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
      setSubTab("requests");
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
      setSubTab("requests");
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
            <TenantScopeBadge
              label="Akun Pribadi (Global)"
              description="Hak data pribadi UU PDP berlaku untuk akun login Anda di seluruh tenant sehingga filter outlet di header dinonaktifkan sementara."
            />
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Tinjau bukti persetujuan, unduh salinan data pribadi JSON, atau ajukan penghapusan akun mandiri.
          </p>
        </div>
        <StatusBadge label="UU PDP Ready" tone="success" dot />
      </header>

      <SettingsSubNav />

      <div className="inline-flex flex-wrap rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {([
          { id: "requests", label: `Permintaan Data (${tickets.length})`, Icon: FileText },
          { id: "consents", label: `Bukti Persetujuan (${consents.length})`, Icon: ShieldCheck },
        ] as Array<{ id: "requests" | "consents"; label: string; Icon: typeof FileText }>).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
              subTab === id
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          {subTab === "requests" ? (
            <SurfaceCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
                  Riwayat Permintaan Data (UU PDP)
                </h2>
                <StatusBadge label={`${pendingCount} Aktif`} tone={pendingCount > 0 ? "warning" : "neutral"} dot />
              </div>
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
                    render: (v) => (
                      <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {formatPrivacyDateTime(String(v))}
                      </span>
                    ),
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
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)] disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {downloadingId === row.id ? "..." : "Unduh"}
                      </button>
                    ) : null}
                    {canCancelPrivacyRequest(row.status) ? (
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(row)}
                        aria-label="Batalkan permintaan"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--danger)]/40 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]/40"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                )}
              />
            </SurfaceCard>
          ) : (
            <PrivacyConsentsCard
              consents={consents}
              isLoading={consentsQuery.isLoading}
              isError={consentsQuery.isError}
              errorMessage={consentsQuery.error?.message}
              onRetry={() => void consentsQuery.refetch()}
            />
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <SurfaceCard className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                Status &amp; Aksi Data Pribadi
              </h2>
              <StatusBadge label="Dual-Role" tone="info" />
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Bukti Persetujuan</dt>
                <dd className="font-mono font-bold tabular-nums text-[var(--success-fg)]">{consents.length}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Permintaan Aktif</dt>
                <dd className="font-mono font-bold tabular-nums text-[var(--warning-fg)]">{pendingCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Total Riwayat Tiket</dt>
                <dd className="font-mono font-bold tabular-nums text-[var(--text)]">{tickets.length}</dd>
              </div>
            </dl>

            <div className="space-y-2 border-t border-[var(--border)]/70 pt-3">
              <ActionButton
                disabled={exportMutation.isPending}
                onClick={() => exportMutation.mutate()}
                className="min-h-10 w-full justify-center gap-1.5"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {exportMutation.isPending ? "Membuat Tiket..." : "Minta Ekspor Data"}
              </ActionButton>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteModalOpen(true)}
                className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--danger)]/50 bg-[var(--danger-bg)]/40 px-4 text-xs font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]/70 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Ajukan Hapus Akun
              </button>
            </div>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="tenant-privacy-uupdp"
            compact
            title="Pemisahan Peran UU PDP"
            summary="Craftelist menjadi Data Controller akun global pengguna, sedangkan setiap bakery menjadi Data Controller data operasional pesanan, resep, dan pelanggan."
            items={[
              {
                term: "Ekspor Data Pribadi",
                description: "Snapshot JSON hanya memuat profil & persetujuan milik Anda sendiri (tanpa password hash atau kredensial rahasia).",
              },
              {
                term: "Penghapusan Akun",
                description: "Anonimisasi PII menjaga integritas histori transaksi & laporan keuangan tetap utuh (append-only).",
              },
            ]}
          />
        </aside>
      </div>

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
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--danger)]/50 bg-[var(--danger-bg)]/60 px-4 text-xs font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
