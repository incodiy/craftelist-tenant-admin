"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  EmptyState,
  ErrorState,
  MoneyText,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { FinancePaginationBar } from "@/features/finance/FinancePaginationBar";
import type { SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  deleteCapexAsset,
  listCapexAssets,
  type CapexAssetDto,
  type CapexCategoryDto,
} from "@/lib/capex-api";
import {
  capexStatusMeta,
  depreciationStatusMeta,
  ROI_FILTER_OPTIONS,
} from "@/lib/capex-utils";

type CapexRow = CapexAssetDto & Record<string, unknown>;

export function CapexListPanel({
  auth,
  outletIdParam,
  categories,
  categoryFilter,
  onCategoryFilterChange,
  canManage,
  canDispose,
  onViewDetail,
  onOpenStatus,
  onOpenDispose,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  outletIdParam?: string;
  categories: CapexCategoryDto[];
  categoryFilter: string;
  onCategoryFilterChange: (next: string) => void;
  canManage: boolean;
  canDispose: boolean;
  onViewDetail: (asset: CapexAssetDto) => void;
  onOpenStatus: (asset: CapexAssetDto) => void;
  onOpenDispose: (asset: CapexAssetDto) => void;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roiFilter, setRoiFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [includeDisposed, setIncludeDisposed] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [deleteTarget, setDeleteTarget] = useState<CapexAssetDto | null>(null);

  const listQ = useQuery({
    queryKey: [
      "finance", "capex", auth.tenantId, outletIdParam ?? "all", categoryFilter,
      statusFilter, roiFilter, search, dateFrom, dateTo, includeDisposed, page, perPage,
    ],
    queryFn: () =>
      listCapexAssets(auth, {
        page,
        per_page: perPage,
        outlet_id: outletIdParam,
        category_id: categoryFilter || undefined,
        status: statusFilter || undefined,
        roi_status: roiFilter || undefined,
        search: search || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        include_disposed: includeDisposed,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteCapexAsset(auth, id),
    onSuccess: (res) => {
      setDeleteTarget(null);
      onFeedback({
        kind: "success",
        text: res.data.cash_entry_reversed
          ? "Aset dihapus dan entri kas CAPEX_OUT otomatis dibalik (append-only)."
          : "Aset CapEx berhasil dihapus.",
      });
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-summary"] });
      void qc.invalidateQueries({ queryKey: ["finance", "cash-ledger"] });
    },
    onError: (e) => {
      setDeleteTarget(null);
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus aset CapEx." });
    },
  });

  const resetFilters = () => {
    setSearch("");
    onCategoryFilterChange("");
    setStatusFilter("");
    setRoiFilter("");
    setDateFrom("");
    setDateTo("");
    setIncludeDisposed(false);
    setPage(1);
  };

  const columns: CraftTableProps<CapexRow>["columns"] = [
    {
      key: "name",
      label_id: "Aset / Kode",
      label_en: "Asset",
      sortable: true,
      render: (_v, row) => (
        <div className="space-y-0.5">
          <p className="font-semibold text-[var(--text)]">{row.name}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <span className="font-mono">{row.asset_code ?? "Tanpa kode"}</span>
            {row.category_name ? <span>· {row.category_name}</span> : null}
            {row.is_pre_cutover ? <StatusBadge label="Pra-Cutover" tone="neutral" /> : null}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      render: (v) => {
        const m = capexStatusMeta(String(v ?? "ACTIVE"));
        return <StatusBadge label={m.label} tone={m.tone} dot />;
      },
    },
    {
      key: "acquisition_cost",
      label_id: "Perolehan",
      label_en: "Cost",
      align: "right",
      render: (v, row) => (
        <div className="space-y-0.5 text-right">
          <MoneyText value={String(v ?? "0")} className="font-mono text-xs font-semibold tabular-nums" />
          <p className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">Bobot {row.cost_weight_pct}%</p>
        </div>
      ),
    },
    {
      key: "net_book_value",
      label_id: "Nilai Buku & Susut",
      label_en: "NBV",
      align: "right",
      render: (v, row) => {
        const dm = depreciationStatusMeta(row.depreciation_status);
        return (
          <div className="space-y-0.5 text-right">
            <MoneyText value={String(v ?? "0")} className="font-mono text-xs font-semibold tabular-nums" />
            <div className="flex justify-end">
              <StatusBadge label={dm.label} tone={dm.tone} />
            </div>
          </div>
        );
      },
    },
    {
      key: "payback_progress_pct",
      label_id: "ROI Proporsional",
      label_en: "ROI",
      render: (v, row) => (
        <div className="space-y-1">
          <span className="font-mono text-xs font-semibold tabular-nums">{String(v ?? "0")}%</span>
          <div>
            <StatusBadge
              label={row.is_paid_back ? "Balik Modal" : row.estimated_months_to_payback ? `Est. ${row.estimated_months_to_payback} bln` : "Menunggu Laba"}
              tone={row.is_paid_back ? "success" : "info"}
            />
          </div>
        </div>
      ),
    },
  ];

  const items = listQ.data?.data ?? [];
  const total = listQ.data?.meta?.total ?? items.length;

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-3 p-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari nama, kode, vendor, no. seri..."
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
          />
          <CraftSelect
            id="capex-filter-category"
            value={categoryFilter}
            onChange={(v) => { onCategoryFilterChange(v); setPage(1); }}
            options={[
              { value: "", label: "Semua Kategori" },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <CraftSelect
            id="capex-filter-status"
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1); }}
            options={[
              { value: "", label: "Semua Status" },
              { value: "ACTIVE", label: "Aktif" },
              { value: "UNDER_MAINTENANCE", label: "Perawatan" },
              { value: "DISPOSED", label: "Dilepas (DISPOSED)" },
            ]}
          />
          <CraftSelect
            id="capex-filter-roi"
            value={roiFilter}
            onChange={(v) => { setRoiFilter(v); setPage(1); }}
            options={ROI_FILTER_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40 shrink-0">
              <CraftDateInput id="capex-date-from" value={dateFrom} onChange={(v) => { setDateFrom(v); setPage(1); }} placeholder="Beli dari..." />
            </div>
            <span className="text-xs text-[var(--text-muted)]">s.d.</span>
            <div className="w-40 shrink-0">
              <CraftDateInput id="capex-date-to" value={dateTo} onChange={(v) => { setDateTo(v); setPage(1); }} placeholder="Sampai..." />
            </div>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 pl-2 text-xs text-[var(--text)]">
              <input
                type="checkbox"
                checked={includeDisposed}
                onChange={(e) => { setIncludeDisposed(e.target.checked); setPage(1); }}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Tampilkan aset dilepas (DISPOSED)
            </label>
          </div>
          <ActionButton variant="secondary" onClick={resetFilters}>Reset Filter</ActionButton>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-3 p-4">
        {listQ.isLoading ? (
          <SkeletonBlock className="h-48 w-full" />
        ) : listQ.isError ? (
          <ErrorState message={listQ.error.message} onRetry={() => void listQ.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title="Tidak ada aset CapEx yang cocok"
            description="Ubah filter pencarian atau catat investasi mesin/peralatan baru."
            actionLabel={canManage ? "+ Catat Aset CapEx" : undefined}
            onAction={canManage ? () => router.push("/finance/capex/create") : undefined}
          />
        ) : (
          <>
            <CraftTable<CapexRow>
              tableId="finance-capex-table"
              tier="enterprise"
              language="id"
              data={items as CapexRow[]}
              columns={columns}
              enableRowDuplicate={false}
              enableAuditDrawer={false}
              onRowClick={(row) => onViewDetail(row)}
              onRefresh={() => void listQ.refetch()}
              actions={(row) => (
                <RowActions
                  onView={() => onViewDetail(row)}
                  viewLabel={`Detail ${row.name}`}
                  onEdit={canManage && row.status !== "DISPOSED" ? () => router.push(`/finance/capex/${row.id}/edit`) : undefined}
                  editLabel={`Edit ${row.name}`}
                  onDelete={canDispose && !row.has_depreciation_runs && row.status !== "DISPOSED" ? () => setDeleteTarget(row) : undefined}
                  deleteLabel={`Hapus ${row.name}`}
                  deleteDisabled={deleteMut.isPending}
                  overflowItems={
                    row.status !== "DISPOSED" && (canManage || canDispose)
                      ? [
                          ...(canManage ? [{ id: "toggle-status", label: row.status === "ACTIVE" ? "Tandai Perawatan" : "Aktifkan Kembali", onSelect: () => onOpenStatus(row) }] : []),
                          ...(canDispose ? [{ id: "dispose", label: "Pelepasan (Dispose)", danger: true, onSelect: () => onOpenDispose(row) }] : []),
                        ]
                      : undefined
                  }
                />
              )}
            />
            <FinancePaginationBar
              idPrefix="capex-list"
              total={total}
              unitLabel="aset"
              page={page}
              perPage={perPage}
              onPageChange={setPage}
              onPerPageChange={setPerPage}
            />
          </>
        )}
      </SurfaceCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Aset CapEx?"
        description={
          deleteTarget
            ? deleteTarget.cash_ledger_entry_id
              ? `Aset "${deleteTarget.name}" akan dinonaktifkan dan entri kas CAPEX_OUT otomatis dibalik (append-only).`
              : `Aset "${deleteTarget.name}" akan dinonaktifkan dari daftar aktif.`
            : ""
        }
        confirmLabel="Ya, Hapus"
        danger
        loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
