"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  Copy,
  EmptyState,
  ErrorState,
  ExternalLink,
  MapPin,
  Plus,
  Power,
  RotateCcw,
  RowActions,
  StatusBadge,
  SurfaceCard,
  type RowOverflowItem,
} from "@craftelist/ui/primitives";
import { InventoryTabLayout } from "@/features/inventory/InventoryTabLayout";
import { formatIndoDateShort } from "@/lib/date-utils";
import {
  deleteOutlet,
  getOutletSubscriptionQuota,
  listOutlets,
  rotateOutletQr,
  updateOutletStatus,
  type OutletDto,
} from "@/lib/outlets-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { OutletDetailDrawer } from "./OutletDetailDrawer";
import { OutletsSidebar } from "./OutletsSidebar";
import {
  buildGoogleMapsUrl,
  canManageOutlets,
  formatCoords,
  getOutletDeleteBlockReason,
} from "./outlets-utils";

type OutletRow = OutletDto & Record<string, unknown>;
type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function OutletsManager() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const canManage = !activeRole || canManageOutlets(activeRole);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OutletDto | null>(null);
  const [rotateTarget, setRotateTarget] = useState<OutletDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const listQuery = useQuery({
    queryKey: ["tenant", "outlets", activeTenantId],
    queryFn: () => listOutlets(auth, { page: 1, per_page: 100 }),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const quotaQuery = useQuery({
    queryKey: ["tenant", "subscription-quota", activeTenantId],
    queryFn: () => getOutletSubscriptionQuota(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["tenant", "outlets"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "outlet-detail"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "subscription-quota"] });
  };

  const toggleMutation = useMutation({
    mutationFn: (o: OutletDto) => updateOutletStatus(auth, o.id, { is_open: !o.is_open }),
    onSuccess: (res) => {
      setFeedback({
        kind: "success",
        text: `Outlet ${res.data.name} sekarang ${res.data.is_open ? "BUKA" : "TUTUP"}.`,
      });
      refreshAll();
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengubah status outlet.",
      });
    },
  });

  const rotateMutation = useMutation({
    mutationFn: (o: OutletDto) => rotateOutletQr(auth, o.id),
    onSuccess: (res) => {
      setRotateTarget(null);
      setFeedback({
        kind: "success",
        text: `Token QR untuk ${res.data.name} berhasil diputar.`,
      });
      refreshAll();
    },
    onError: (err) => {
      setRotateTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memutar token QR.",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (o: OutletDto) => deleteOutlet(auth, o.id),
    onSuccess: () => {
      const name = deleteTarget?.name ?? "Outlet";
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: `${name} berhasil dinonaktifkan.` });
      refreshAll();
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus outlet.",
      });
    },
  });

  const outlets = listQuery.data?.data ?? [];
  const outletRows: OutletRow[] = useMemo(
    () =>
      outlets.map((o) => ({
        ...o,
        status_label: o.is_open ? "Buka" : "Tutup",
      })),
    [outlets],
  );
  const openCount = outlets.filter((o) => o.is_open).length;
  const closedCount = outlets.length - openCount;
  const dirCount = outlets.filter((o) => o.directory_opt_in).length;
  const quota = quotaQuery.data?.data ?? null;

  const quickFilters = useMemo(
    () => [
      { id: "__all__", label_id: "Semua", label_en: "All", count: outlets.length, filterFn: () => true },
      {
        id: "open",
        label_id: "Buka",
        label_en: "Open",
        count: openCount,
        filterFn: (row: OutletRow) => row.is_open === true,
      },
      {
        id: "closed",
        label_id: "Tutup",
        label_en: "Closed",
        count: closedCount,
        filterFn: (row: OutletRow) => row.is_open === false,
      },
      ...(dirCount > 0
        ? [
            {
              id: "directory",
              label_id: "Direktori Publik",
              label_en: "Directory",
              count: dirCount,
              filterFn: (row: OutletRow) => row.directory_opt_in === true,
            },
          ]
        : []),
    ],
    [outlets.length, openCount, closedCount, dirCount],
  );

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk atau daftarkan bakery Anda untuk mengelola outlet."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist
        </Link>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">Outlet &amp; Lokasi GPS</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola cabang bakery, titik GPS interaktif, jam operasional, aturan PO, dan token QR.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Muat Ulang
          </button>
          {canManage ? (
            <ActionButton onClick={() => router.push("/outlets/create")} className="min-h-10">
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Tambah Outlet
            </ActionButton>
          ) : null}
        </div>
      </header>

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-bold opacity-80 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      ) : null}

      <InventoryTabLayout
        sidebar={
          <OutletsSidebar
            total={outlets.length}
            openCount={openCount}
            closedCount={closedCount}
            dirCount={dirCount}
            isLoading={listQuery.isLoading}
            quota={quota}
            quotaError={quotaQuery.isError ? quotaQuery.error.message : null}
            onRetryQuota={() => void quotaQuery.refetch()}
          />
        }
      >
        {listQuery.isError ? (
          <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
        ) : null}

        <CraftTable<OutletRow>
          tableId="tenant-outlets-table-v2"
          tier="enterprise"
          language="id"
          data={outletRows}
          isLoading={listQuery.isLoading}
          searchPlaceholder="Cari kode, nama, kota, atau alamat outlet..."
          emptyMessage="Belum ada cabang bakery terdaftar. Klik 'Tambah Outlet' untuk memulai."
          filterChips={quickFilters}
          enableExport
          exportFilename="craftelist-outlets"
          enableColumnToggle
          onRefresh={() => void listQuery.refetch()}
          columns={[
            {
              key: "code",
              label_id: "Kode & Tanggal",
              label_en: "Code",
              sortable: true,
              render: (_v, row) => (
                <div>
                  <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.code}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {formatIndoDateShort(row.created_at)}
                  </p>
                </div>
              ),
            },
            {
              key: "name",
              label_id: "Nama Outlet & Alamat",
              label_en: "Outlet",
              sortable: true,
              render: (_v, row) => (
                <div className="max-w-[260px]">
                  <p className="truncate text-xs font-semibold text-[var(--text)]">{row.name}</p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">
                    {row.address || "Alamat belum diisi"}
                    {row.district ? ` · ${row.district}` : ""}
                  </p>
                </div>
              ),
            },
            {
              key: "city",
              label_id: "Kota & GPS",
              label_en: "City & GPS",
              sortable: true,
              filterType: "select",
              render: (_v, row) => {
                const coords = formatCoords(row.latitude, row.longitude);
                const mapsUrl = buildGoogleMapsUrl(row.latitude, row.longitude);
                return (
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium text-[var(--text)]">{row.city || "—"}</p>
                    {coords && mapsUrl ? (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-[var(--primary)] hover:underline"
                      >
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {coords}
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-[10px] text-[var(--text-muted)]">GPS belum diatur</span>
                    )}
                  </div>
                );
              },
            },
            {
              key: "daily_po_quota",
              label_id: "PO & Gudang",
              label_en: "PO Rules",
              sortable: true,
              render: (_v, row) => (
                <div className="space-y-0.5 text-[11px]">
                  <p className="font-mono tabular-nums text-[var(--text)]">
                    {row.daily_po_quota > 0 ? `${row.daily_po_quota}/hari` : "Tak dibatasi"}
                    {row.po_cutoff_time ? ` · ${row.po_cutoff_time}` : ""}
                  </p>
                  <p className="truncate text-[10px] text-[var(--text-muted)]">
                    {row.production_source_warehouse_name || "Gudang default"} · {row.staff_count} staf
                  </p>
                </div>
              ),
            },
            {
              key: "status_label",
              label_id: "Status",
              label_en: "Status",
              sortable: true,
              render: (_v, row) => (
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge
                    label={row.is_open ? "Buka" : "Tutup"}
                    tone={row.is_open ? "success" : "warning"}
                    dot
                  />
                  {row.directory_opt_in ? (
                    <StatusBadge label="Direktori Publik" tone="info" />
                  ) : null}
                </div>
              ),
            },
          ]}
          actions={(row) => {
            const deleteBlock = getOutletDeleteBlockReason(row);
            const overflowItems: RowOverflowItem[] = [
              {
                id: "copy-qr",
                label: "Salin Token QR",
                icon: <Copy className="h-3.5 w-3.5" />,
                onSelect: () => {
                  void navigator.clipboard.writeText(row.qr_token).then(() => {
                    setFeedback({ kind: "success", text: `Token QR ${row.code} disalin.` });
                  });
                },
              },
              ...(canManage
                ? [
                    {
                      id: "toggle-status",
                      label: row.is_open ? "Tutup Outlet" : "Buka Outlet",
                      icon: <Power className="h-3.5 w-3.5" />,
                      disabled: toggleMutation.isPending,
                      onSelect: () => toggleMutation.mutate(row),
                    },
                    {
                      id: "rotate-qr",
                      label: "Putar Token QR",
                      icon: <RotateCcw className="h-3.5 w-3.5" />,
                      onSelect: () => setRotateTarget(row),
                    },
                  ]
                : []),
            ];

            return (
              <RowActions
                onView={() => setDetailId(row.id)}
                viewLabel="Lihat detail outlet"
                onEdit={canManage ? () => router.push(`/outlets/${row.id}/edit`) : undefined}
                editLabel="Edit outlet"
                onDelete={canManage ? () => setDeleteTarget(row) : undefined}
                deleteLabel="Hapus outlet"
                deleteDisabled={Boolean(deleteBlock)}
                deleteDisabledReason={deleteBlock ?? undefined}
                overflowItems={overflowItems}
              />
            );
          }}
        />
      </InventoryTabLayout>

      <OutletDetailDrawer
        outletId={detailId}
        auth={auth}
        canManage={canManage}
        onClose={() => setDetailId(null)}
        onFeedback={(fb) => setFeedback(fb)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Outlet ${deleteTarget?.name ?? ""}?`}
        description="Outlet akan dinonaktifkan secara aman tanpa menghapus riwayat transaksi."
        confirmLabel={deleteMutation.isPending ? "Menghapus..." : "Hapus"}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
      />

      <ConfirmDialog
        open={Boolean(rotateTarget)}
        title={`Putar Token QR ${rotateTarget?.name ?? ""}?`}
        description="Token QR lama tidak akan berlaku lagi. Pastikan QR fisik di cabang diperbarui."
        confirmLabel={rotateMutation.isPending ? "Memutar..." : "Ya, Putar Token"}
        onCancel={() => setRotateTarget(null)}
        onConfirm={() => rotateTarget && rotateMutation.mutate(rotateTarget)}
      />
    </div>
  );
}
