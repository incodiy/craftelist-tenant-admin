"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSlidingTabs,
  EmptyState,
  ErrorState,
  Plus,
  RotateCcw,
  RowActions,
  StatCard,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { InventoryTabLayout } from "@/features/inventory/InventoryTabLayout";
import {
  deleteMasterRecord,
  listMasterRecords,
  type MasterRecord,
  type MasterSlug,
} from "@/lib/masters-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { MasterFormModal } from "./MasterFormModal";
import { getMasterColumns, type MasterTableRow } from "./MasterTableColumns";
import {
  canManageMasters,
  getMasterTabMeta,
  isMasterSlug,
  MASTER_TAB_LIST,
} from "./masters-config";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function MastersHub() {
  const router = useRouter();
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();

  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<MasterSlug>(isMasterSlug(initialTab) ? initialTab : "warehouses");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MasterRecord | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const onPopState = () => {
      const p = new URLSearchParams(window.location.search).get("tab");
      if (isMasterSlug(p)) setTab(p);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const canManage = !activeRole || canManageMasters(activeRole);
  const meta = getMasterTabMeta(tab);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const isOutletScopedTab =
    tab === "warehouses" ||
    tab === "storage-locations" ||
    tab === "delivery-zones" ||
    tab === "couriers";

  const listQuery = useQuery({
    queryKey: ["tenant", "masters", activeTenantId, tab, isOutletScopedTab ? (activeOutletId ?? "all") : "global"],
    queryFn: () =>
      listMasterRecords(auth, tab, {
        page: 1,
        perPage: 100,
        ...(isOutletScopedTab && outletIdParam ? { outletId: outletIdParam } : {}),
      }),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const deleteMutation = useMutation({
    mutationFn: (row: MasterRecord) => deleteMasterRecord(auth, tab, row.id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: `${meta.singular} berhasil dinonaktifkan.` });
      void qc.invalidateQueries({ queryKey: ["tenant", "masters"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : `Gagal menghapus ${meta.singular.toLowerCase()}.`,
      });
    },
  });

  const rows = useMemo(() => (listQuery.data?.data ?? []) as MasterTableRow[], [listQuery.data]);
  const columns = useMemo(() => getMasterColumns(tab), [tab]);
  const activeCount = useMemo(
    () => rows.filter((r) => r.is_active !== false).length,
    [rows],
  );
  const hasActiveFlag = tab === "waste-reasons" || tab === "payment-methods" || tab === "delivery-zones" || tab === "couriers";

  const handleSelectTab = (next: string) => {
    if (!isMasterSlug(next)) return;
    setTab(next);
    setFeedback(null);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState({}, "", url.toString());
  };

  const handleCreate = () => {
    if (tab === "suppliers") {
      router.push("/masters/suppliers/create");
      return;
    }
    if (tab === "payment-methods") {
      router.push("/masters/payment-methods/create");
      return;
    }
    setEditing(null);
    setModalOpen(true);
  };

  const handleEdit = (row: MasterRecord) => {
    if (tab === "suppliers") {
      router.push(`/masters/suppliers/${row.id}/edit`);
      return;
    }
    if (tab === "payment-methods") {
      router.push(`/masters/payment-methods/${row.id}/edit`);
      return;
    }
    setEditing(row);
    setModalOpen(true);
  };

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengelola Master Data referensi bisnis."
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
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text)]">Master Data</h1>
            {!isOutletScopedTab ? <TenantScopeBadge /> : null}
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola seluruh entitas referensi bisnis dinamis yang terhubung ke katalog, persediaan, POS, dan keuangan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void listQuery.refetch()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Muat Ulang
          </button>
          {canManage ? (
            <ActionButton onClick={handleCreate} className="min-h-10">
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Tambah {meta.singular}
            </ActionButton>
          ) : null}
        </div>
      </header>

      <CraftSlidingTabs
        tabs={MASTER_TAB_LIST.map((t) => ({ id: t.slug, label: t.label }))}
        activeId={tab}
        onChange={handleSelectTab}
      />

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
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <StatCard
                label={`Total ${meta.label}`}
                value={rows.length}
                subtitle="Terdaftar aktif"
                tone="neutral"
                loading={listQuery.isLoading}
              />
              {hasActiveFlag ? (
                <StatCard
                  label="Status Aktif"
                  value={activeCount}
                  subtitle={`${rows.length - activeCount} nonaktif`}
                  tone="success"
                  loading={listQuery.isLoading}
                  progress={rows.length ? (activeCount / rows.length) * 100 : 0}
                />
              ) : (
                <StatCard
                  label="Total Entitas"
                  value={MASTER_TAB_LIST.length}
                  subtitle="Tabel dinamis RLS"
                  tone="info"
                  loading={false}
                />
              )}
            </div>

            <ContextualGuideBanner
              compact
              storageKey={`masters-${tab}`}
              title={`Panduan ${meta.label}`}
              summary={meta.description}
              items={meta.guideItems}
            />
          </>
        }
      >
        {listQuery.isError ? (
          <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} />
        ) : null}

        <div key={tab} className="craft-tab-panel">
          <CraftTable<MasterTableRow>
            tableId={`tenant-masters-${tab}`}
            tier="enterprise"
            language="id"
            data={rows}
            isLoading={listQuery.isLoading}
            searchPlaceholder={`Cari ${meta.label.toLowerCase()}...`}
            emptyMessage={`Belum ada data ${meta.label.toLowerCase()}. Klik 'Tambah ${meta.singular}' untuk menambahkan.`}
            enableExport
            exportFilename={`craftelist-master-${tab}`}
            enableColumnToggle
            onRefresh={() => void listQuery.refetch()}
            columns={columns}
            actions={
              canManage
                ? (row) => (
                    <RowActions
                      onEdit={() => handleEdit(row)}
                      editLabel={`Edit ${meta.singular.toLowerCase()}`}
                      onDelete={() => setDeleteTarget(row)}
                      deleteLabel={`Hapus ${meta.singular.toLowerCase()}`}
                    />
                  )
                : undefined
            }
          />
        </div>
      </InventoryTabLayout>

      <MasterFormModal
        open={modalOpen}
        slug={tab}
        editing={editing}
        auth={auth}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={(text) => setFeedback({ kind: "success", text })}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus ${meta.singular} ${String(deleteTarget?.name ?? "")}?`}
        description="Data akan dinonaktifkan secara aman (soft delete) tanpa merusak riwayat transaksi terkait."
        confirmLabel={deleteMutation.isPending ? "Menghapus..." : "Hapus"}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
      />
    </div>
  );
}
