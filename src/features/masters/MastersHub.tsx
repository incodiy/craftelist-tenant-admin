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
  FeedbackBanner,
  Plus,
  RotateCcw,
  RowActions,
  SectionCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { BranchDataSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { StickyFormLayout } from "@/components/StickyFormLayout";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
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
  const hasActiveFlag = tab === "waste-reasons" || tab === "payment-methods" || tab === "delivery-zones" || tab === "couriers" || tab === "substitution-groups";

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
    <section className="space-y-5">
      <PageHeader
        title="Master Data"
        subtitle="Kelola seluruh entitas referensi bisnis dinamis yang terhubung ke katalog, persediaan, POS, dan keuangan."
        scopeBadge={!isOutletScopedTab ? <TenantScopeBadge /> : undefined}
        actions={
          <>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => void listQuery.refetch()}
              className="min-h-10 gap-1.5"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Muat Ulang
            </ActionButton>
            {canManage ? (
              <ActionButton onClick={handleCreate} className="min-h-10 gap-1.5">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah {meta.singular}
              </ActionButton>
            ) : null}
          </>
        }
      />

      <BranchDataSubNav />

      <CraftSlidingTabs
        tabs={MASTER_TAB_LIST.map((t) => ({ id: t.slug, label: t.label }))}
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
                  Ringkasan {meta.label}
                </h2>
                <StatusBadge label={`${MASTER_TAB_LIST.length} Entitas`} tone="info" />
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Total {meta.label}</dt>
                  <dd className="font-mono font-bold tabular-nums text-[var(--text)]">
                    {listQuery.isLoading ? "—" : rows.length}
                  </dd>
                </div>
                {hasActiveFlag ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[var(--text-muted)]">Status Aktif</dt>
                      <dd className="font-mono font-bold tabular-nums text-[var(--success-fg)]">
                        {listQuery.isLoading ? "—" : `${activeCount} / ${rows.length}`}
                      </dd>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                      <div
                        className="h-full rounded-full bg-[var(--success)] transition-all"
                        style={{ width: `${rows.length ? Math.round((activeCount / rows.length) * 100) : 0}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Cakupan Data</dt>
                    <dd className="font-semibold text-[var(--text)]">
                      {isOutletScopedTab ? "Per Cabang" : "Global Tenant"}
                    </dd>
                  </div>
                )}
              </dl>

              {canManage ? (
                <ActionButton onClick={handleCreate} className="min-h-10 w-full justify-center gap-1.5">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tambah {meta.singular}
                </ActionButton>
              ) : null}
            </SurfaceCard>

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

        <SectionCard
          title={`Daftar ${meta.label}`}
          subtitle={meta.description}
          aside={<StatusBadge label={`${rows.length} Baris`} tone="neutral" />}
          className="space-y-4"
        >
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
        </SectionCard>
      </StickyFormLayout>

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
    </section>
  );
}
