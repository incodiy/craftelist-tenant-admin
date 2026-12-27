"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  DetailDrawer,
  DetailKeyValueGrid,
  EmptyState,
  ErrorState,
  formatIdr,
  MoneyText,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  deleteCapexAsset,
  listCapexAssets,
  type CapexAsset,
} from "@/lib/f6b-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type CapexRow = CapexAsset & Record<string, unknown>;

export function CapexTab() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId } = useTenantContextStore();
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [detailAsset, setDetailAsset] = useState<CapexAsset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CapexAsset | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const query = useQuery({
    queryKey: ["finance", "capex", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => listCapexAssets(auth, outletIdParam),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteCapexAsset(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Aset CapEx berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
    },
    onError: (e) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus aset CapEx." });
    },
  });

  if (query.isLoading) return <SkeletonBlock className="h-48 w-full" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  const items = query.data?.data ?? [];
  const totalCost = items.reduce((acc, a) => acc + Number(a.acquisition_cost), 0);
  const totalRemaining = items.reduce((acc, a) => acc + Number(a.remaining_to_payback), 0);

  const columns: CraftTableProps<CapexRow>["columns"] = [
    { key: "name", label_id: "Nama Aset / Mesin", label_en: "Asset Name", sortable: true },
    { key: "purchase_date", label_id: "Tgl Beli", label_en: "Purchase Date", sortable: true },
    {
      key: "acquisition_cost",
      label_id: "Nilai Investasi",
      label_en: "Cost",
      align: "right",
      render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
    },
    {
      key: "payback_progress_pct",
      label_id: "Progress ROI",
      label_en: "ROI Progress",
      render: (v, row) => (
        <div className="space-y-1">
          <span className="font-mono text-xs font-semibold tabular-nums">{String(v ?? "0")}%</span>
          <StatusBadge
            label={row.is_paid_back ? "Balik Modal" : `Sisa Est. ${row.estimated_months_to_payback ?? "-"} bln`}
            tone={row.is_paid_back ? "success" : "info"}
          />
        </div>
      ),
    },
    {
      key: "remaining_to_payback",
      label_id: "Sisa Balik Modal",
      label_en: "Remaining",
      align: "right",
      render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          Pantau investasi mesin &amp; peralatan terpisah dari beban P&amp;L operasional.
        </p>
        <Link
          href="/finance/capex/create"
          className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] shadow-sm transition hover:bg-[var(--primary-hover)]"
        >
          + Catat Aset CapEx
        </Link>
      </div>

      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid gap-3 sm:grid-cols-3">
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Total Investasi CapEx</p>
          <MoneyText value={totalCost.toFixed(4)} className="mt-1 block font-mono text-lg font-bold tabular-nums" />
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Sisa Target Balik Modal</p>
          <MoneyText value={totalRemaining.toFixed(4)} className="mt-1 block font-mono text-lg font-bold tabular-nums" />
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Jumlah Aset Aktif</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums">{items.length} Aset</p>
        </SurfaceCard>
      </div>

      <SurfaceCard className="p-4">
        {items.length === 0 ? (
          <EmptyState
            title="Belum ada aset CapEx"
            description="Catat pembelian mesin oven, mixer, atau chiller untuk memantau estimasi balik modal."
          />
        ) : (
          <CraftTable<CapexRow>
            tableId="finance-capex-table"
            tier="enterprise"
            language="id"
            data={items as CapexRow[]}
            columns={columns}
            enableRowDuplicate={false}
            enableAuditDrawer={false}
            onRowClick={(row) => setDetailAsset(row)}
            onRefresh={() => void query.refetch()}
            actions={(row) => (
              <RowActions
                onView={() => setDetailAsset(row)}
                viewLabel={`Detail ${row.name}`}
                onEdit={() => router.push(`/finance/capex/${row.id}/edit`)}
                editLabel={`Edit ${row.name}`}
                onDelete={() => setDeleteTarget(row)}
                deleteLabel={`Hapus ${row.name}`}
                deleteDisabled={deleteMut.isPending}
              />
            )}
          />
        )}
      </SurfaceCard>

      <DetailDrawer
        open={Boolean(detailAsset)}
        onClose={() => setDetailAsset(null)}
        maxWidthClass="max-w-lg"
        title={detailAsset ? detailAsset.name : "Detail Aset CapEx"}
        subtitle={detailAsset ? `Dibeli pada ${detailAsset.purchase_date}` : undefined}
        badge={
          detailAsset ? (
            <StatusBadge
              label={detailAsset.is_paid_back ? "Balik Modal" : `${detailAsset.payback_progress_pct}%`}
              tone={detailAsset.is_paid_back ? "success" : "info"}
              dot
            />
          ) : null
        }
        footer={
          <>
            {detailAsset ? (
              <Link
                href={`/finance/capex/${detailAsset.id}/edit`}
                className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)]"
              >
                Edit Aset
              </Link>
            ) : null}
            <ActionButton variant="secondary" onClick={() => setDetailAsset(null)}>
              Tutup
            </ActionButton>
          </>
        }
      >
        {detailAsset ? (
          <DetailKeyValueGrid
            items={[
              { label: "Nilai Akuisisi", value: formatIdr(detailAsset.acquisition_cost), mono: true },
              { label: "Target Balik Modal", value: detailAsset.target_payback_months ? `${detailAsset.target_payback_months} bulan` : null, mono: true },
              { label: "Akumulasi Laba Bersih", value: formatIdr(detailAsset.accumulated_net_profit), mono: true },
              { label: "Sisa Balik Modal", value: formatIdr(detailAsset.remaining_to_payback), mono: true },
              { label: "Estimasi Sisa Bulan", value: detailAsset.estimated_months_to_payback ? `${detailAsset.estimated_months_to_payback} bln` : null, mono: true },
              { label: "Progres ROI", value: `${detailAsset.payback_progress_pct}%`, mono: true },
              { label: "Catatan", value: detailAsset.notes, fullWidth: true },
            ]}
          />
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Aset CapEx?"
        description={deleteTarget ? `Aset "${deleteTarget.name}" akan dinonaktifkan dari daftar aktif (catatan kas historis tetap tersimpan).` : ""}
        confirmLabel="Ya, Hapus"
        danger
        loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
