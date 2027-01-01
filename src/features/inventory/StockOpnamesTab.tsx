"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftDateInput,
  ErrorState,
  FeedbackBanner,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { TenantApiError } from "@/lib/api-client";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useInventoryPermissions } from "@/hooks/useInventoryPermissions";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import {
  cancelStockOpname,
  getStockOpnamesSummary,
  getWasteAnalytics,
  listStockOpnames,
  postStockOpname,
  type StockOpnameDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  compareDecimalStringsSafe,
  formatCostOrLocked,
  formatQty,
  OPNAME_STATUS_META,
  type FeedbackState,
} from "./inventory-labels";
import { OpnameDetailDrawer } from "./OpnameDetailDrawer";

type OpnameRow = StockOpnameDto & Record<string, unknown>;

export function StockOpnamesTab() {
  const qc = useQueryClient();
  const router = useRouter();
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const perms = useInventoryPermissions(auth);
  const { todayIso, monthStartIso } = useTenantTimezone(auth);
  const canPost = perms.canPostOpname;

  const [dateFrom, setDateFrom] = useState(monthStartIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const [detailTarget, setDetailTarget] = useState<StockOpnameDto | null>(null);
  const [postTarget, setPostTarget] = useState<StockOpnameDto | null>(null);
  const [driftTarget, setDriftTarget] = useState<{ opname: StockOpnameDto; message: string } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StockOpnameDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const summaryQ = useQuery({
    queryKey: ["inventory", "opnames-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getStockOpnamesSummary(outletIdParam),
    enabled: Boolean(activeTenantId),
  });

  const opnamesQuery = useQuery({
    queryKey: ["inventory", "opnames", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => listStockOpnames({ page: 1, per_page: 100, outlet_id: outletIdParam }),
    enabled: Boolean(activeTenantId),
  });

  const wasteQuery = useQuery({
    queryKey: ["inventory", "waste-analytics", activeTenantId, activeOutletId ?? "all", dateFrom, dateTo],
    queryFn: () => getWasteAnalytics({ date_from: dateFrom, date_to: dateTo, outlet_id: outletIdParam }),
    enabled: Boolean(activeTenantId && canPost && perms.canViewCosts),
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["inventory"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots-summary"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
  };

  const postMut = useMutation({
    mutationFn: ({ id, acceptDrift }: { id: string; acceptDrift: boolean }) =>
      postStockOpname(id, { acceptDrift }),
    onSuccess: () => {
      setPostTarget(null);
      setDriftTarget(null);
      setFeedback({
        kind: "success",
        text: "Stock opname berhasil diposting dan saldo lot diperbarui.",
      });
      invalidateAll();
    },
    onError: (err, vars) => {
      const target = postTarget ?? driftTarget?.opname ?? null;
      setPostTarget(null);
      if (
        !vars.acceptDrift &&
        target &&
        err instanceof TenantApiError &&
        err.status === 409 &&
        /berubah|drift|saldo/i.test(err.message)
      ) {
        setDriftTarget({ opname: target, message: err.message });
        return;
      }
      setDriftTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memposting penyesuaian stock opname.",
      });
    },
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelStockOpname(id),
    onSuccess: () => {
      setCancelTarget(null);
      setFeedback({ kind: "success", text: "Draft sesi stock opname berhasil dibatalkan." });
      invalidateAll();
    },
    onError: (err) => {
      setCancelTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membatalkan draft opname.",
      });
    },
  });

  const rows = (opnamesQuery.data?.data ?? []) as OpnameRow[];
  const summary = summaryQ.data?.data;
  const waste = wasteQuery.data?.data;

  const filterChips = useMemo(() => {
    const draftCnt = rows.filter((r) => r.status === "DRAFT").length;
    const postedCnt = rows.filter((r) => r.status === "POSTED").length;
    const cancelledCnt = rows.filter((r) => r.status === "CANCELLED").length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: rows.length, filterFn: () => true },
      ...(draftCnt > 0
        ? [{ id: "DRAFT", label_id: "Draf", label_en: "Draft", count: draftCnt, filterFn: (r: OpnameRow) => r.status === "DRAFT" }]
        : []),
      ...(postedCnt > 0
        ? [{ id: "POSTED", label_id: "Diposting", label_en: "Posted", count: postedCnt, filterFn: (r: OpnameRow) => r.status === "POSTED" }]
        : []),
      ...(cancelledCnt > 0
        ? [{ id: "CANCELLED", label_id: "Dibatalkan", label_en: "Cancelled", count: cancelledCnt, filterFn: (r: OpnameRow) => r.status === "CANCELLED" }]
        : []),
    ];
  }, [rows]);

  const columns: CraftTableProps<OpnameRow>["columns"] = [
    {
      key: "opname_code",
      label_id: "Sesi & Lokasi",
      label_en: "Session",
      sortable: true,
      render: (_v, row) => {
        const first = row.lines[0];
        return (
          <div className="flex items-center gap-3">
            <ItemThumbnail
              src={first?.image_url}
              alt={first?.item_name ?? row.opname_code}
              itemType={first?.item_type}
              size="md"
            />
            <div className="min-w-0">
              <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.opname_code}</p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {row.warehouse_name} · {row.outlet_name}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      filterType: "select",
      render: (val: unknown) => {
        const key = String(val);
        const meta = OPNAME_STATUS_META[key] ?? { label: key, tone: "neutral" as const };
        return <StatusBadge label={meta.label} tone={meta.tone} dot />;
      },
    },
    {
      key: "lines",
      label_id: "Ringkasan Hitung Fisik",
      label_en: "Count Summary",
      render: (_v: unknown, row: OpnameRow) => {
        const first = row.lines[0];
        const extra = Math.max(0, row.lines.length - 1);
        if (!first) return <span className="text-xs text-[var(--text-muted)]">-</span>;
        return (
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-[var(--text)]">
              {first.item_name}{" "}
              {extra > 0 ? (
                <span className="rounded-full bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                  +{extra} lot lain
                </span>
              ) : null}
            </p>
            <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              Sistem {formatQty(first.system_qty, first.base_unit_code)} → Fisik{" "}
              {formatQty(first.counted_qty, first.base_unit_code)} (Δ{" "}
              {formatQty(first.variance_qty, first.base_unit_code)})
            </p>
          </div>
        );
      },
    },
    {
      key: "total_variance_value",
      label_id: "Dampak Nilai",
      label_en: "Value Impact",
      align: "right",
      sortable: true,
      render: (_v, row) => {
        if (!row.cost_visible || row.total_variance_value === null || row.total_variance_value === undefined) {
          return (
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {formatCostOrLocked(null, false, formatIdr)}
            </span>
          );
        }
        const cmp = compareDecimalStringsSafe(row.total_variance_value, "0");
        return (
          <div className="flex items-center justify-end gap-1">
            <span
              className={`font-mono text-xs font-bold tabular-nums ${
                cmp < 0 ? "text-[var(--danger-fg)]" : cmp > 0 ? "text-[var(--success-fg)]" : "text-[var(--text-muted)]"
              }`}
            >
              {formatIdr(row.total_variance_value)}
            </span>
            <InfoTooltip
              align="right"
              title="Dampak Nilai Opname"
              content="Total selisih (Kuantitas Fisik − Sistem) dikalikan biaya aktual per satuan lot. Selisih minus otomatis masuk analitik waste."
            />
          </div>
        );
      },
    },
  ];

  return (
    <InventoryTabLayout
      sidebar={
        <>
          {canPost && perms.canViewCosts ? (
            <div className="space-y-2.5">
              <SurfaceCard className="space-y-2.5 p-3.5">
                <p className="text-xs font-bold text-[var(--text)]">Periode Analitik Waste</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <CraftDateInput
                    id="waste-from"
                    ariaLabel="Dari Tanggal"
                    size="sm"
                    allowClear={false}
                    value={dateFrom}
                    max={dateTo}
                    onChange={setDateFrom}
                  />
                  <CraftDateInput
                    id="waste-to"
                    ariaLabel="Sampai Tanggal"
                    size="sm"
                    allowClear={false}
                    value={dateTo}
                    min={dateFrom}
                    onChange={setDateTo}
                  />
                </div>
              </SurfaceCard>
              {wasteQuery.isError ? (
                <ErrorState message={wasteQuery.error.message} onRetry={() => void wasteQuery.refetch()} />
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
                  <StatCard label="Total Waste & Spoilage" value={formatIdr(waste?.total_waste_value ?? "0")} tone="danger" loading={wasteQuery.isLoading} />
                  <StatCard label="Write-Off & Susut Opname" value={formatIdr(waste?.lot_write_off_value ?? "0")} tone="warning" loading={wasteQuery.isLoading} />
                  <StatCard label="Batch Produksi Gagal" value={formatIdr(waste?.batch_failure_value ?? "0")} tone="neutral" loading={wasteQuery.isLoading} />
                </div>
              )}
              {waste && waste.by_reason.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {waste.by_reason.map((br, i) => (
                    <span
                      key={`${br.reason_name}-${i}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 py-1 font-mono tabular-nums"
                    >
                      <span>{br.reason_name}: {formatIdr(br.total_value)} ({br.incident_count}×)</span>
                      <InfoTooltip
                        title={br.reason_name}
                        content={`Terdapat ${br.incident_count} kejadian senilai ${formatIdr(br.total_value)} (${dateFrom} s.d. ${dateTo}).`}
                      />
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
              <StatCard label="Total Sesi Opname" value={summary?.total_count ?? rows.length} tone="neutral" loading={summaryQ.isLoading} />
              <StatCard label="Menunggu Posting" value={summary?.draft_count ?? 0} tone="warning" loading={summaryQ.isLoading} />
            </div>
          )}

          <ContextualGuideBanner
            storageKey="opnames-waste"
            title="Apa itu Stock Opname & Waste?"
            summary="Pemeriksaan fisik stok gudang/chiller untuk mencocokkan angka sistem dengan kondisi asli di lapangan."
            compact
            defaultOpen
            items={[
              { term: "Draf vs Diposting", description: "Draf bisa diubah atau dibatalkan sebelum diposting ke saldo lot." },
              { term: "Perlindungan Drift", description: "Bila saldo sistem berubah setelah draf dibuat, server memberi peringatan 409 sebelum posting." },
              { term: "Write-Off & Susut", description: "Kerugian bahan kedaluwarsa, dibuang, atau selisih kurang opname." },
            ]}
          />
        </>
      }
    >
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {opnamesQuery.isError ? (
        <ErrorState message={opnamesQuery.error.message} onRetry={() => void opnamesQuery.refetch()} />
      ) : null}

      <CraftTable<OpnameRow>
        tableId="tenant-stock-opnames"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        isLoading={opnamesQuery.isLoading}
        searchPlaceholder="Cari kode opname, gudang, atau nama bahan..."
        emptyMessage="Belum ada sesi stock opname. Klik + Sesi Opname Baru untuk mulai."
        enableExport
        exportFilename="craftelist-stock-opnames"
        enableColumnToggle
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        filterChips={filterChips}
        onRowClick={(row) => setDetailTarget(row)}
        onRefresh={() => {
          void opnamesQuery.refetch();
          void summaryQ.refetch();
          if (canPost && perms.canViewCosts) void wasteQuery.refetch();
        }}
        actions={(row) => (
          <RowActions
            onView={() => setDetailTarget(row)}
            viewLabel="Lihat detail sesi opname"
            onEdit={
              perms.canManageOpname && row.status === "DRAFT"
                ? () => router.push(`/inventory/opnames/${row.id}/edit`)
                : undefined
            }
            editLabel="Edit draf opname"
            onDelete={
              perms.canManageOpname && row.status === "DRAFT"
                ? () => setCancelTarget(row)
                : undefined
            }
            deleteLabel="Batalkan draf opname"
            primaryAction={
              canPost && row.status === "DRAFT" ? (
                <ActionButton
                  type="button"
                  disabled={postMut.isPending}
                  onClick={() => setPostTarget(row)}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  Posting
                </ActionButton>
              ) : null
            }
          />
        )}
      />

      <OpnameDetailDrawer
        opname={detailTarget}
        canPost={canPost}
        canEdit={perms.canManageOpname}
        onClose={() => setDetailTarget(null)}
        onRequestPost={(row) => setPostTarget(row)}
        onRequestCancel={(row) => setCancelTarget(row)}
      />

      <ConfirmDialog
        open={Boolean(postTarget)}
        title="Posting Penyesuaian Opname?"
        description={
          postTarget
            ? `Sesi ${postTarget.opname_code} akan mengubah saldo lot secara permanen dan mencatat selisih kurang sebagai beban waste.`
            : ""
        }
        confirmLabel="Ya, Posting"
        loading={postMut.isPending}
        onCancel={() => setPostTarget(null)}
        onConfirm={() => {
          if (postTarget) postMut.mutate({ id: postTarget.id, acceptDrift: false });
        }}
      />

      <ConfirmDialog
        open={Boolean(driftTarget)}
        title="Saldo Sistem Berubah (Drift)"
        description={
          driftTarget
            ? `${driftTarget.message} Tetap posting dengan menggunakan saldo sistem terbaru (selisih dihitung ulang)?`
            : ""
        }
        confirmLabel="Ya, Tetap Posting"
        loading={postMut.isPending}
        onCancel={() => setDriftTarget(null)}
        onConfirm={() => {
          if (driftTarget) postMut.mutate({ id: driftTarget.opname.id, acceptDrift: true });
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan Draf Opname?"
        description={
          cancelTarget
            ? `Sesi draf ${cancelTarget.opname_code} akan ditandai Dibatalkan. Saldo lot tidak berubah.`
            : ""
        }
        confirmLabel="Ya, Batalkan"
        loading={cancelMut.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelMut.mutate(cancelTarget.id);
        }}
      />
    </InventoryTabLayout>
  );
}
