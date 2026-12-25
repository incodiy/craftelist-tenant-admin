"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  ErrorState,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  getWasteAnalytics,
  listStockOpnames,
  postStockOpname,
  type StockOpnameDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  formatQty,
  OPNAME_STATUS_META,
  type FeedbackState,
} from "./inventory-labels";
import { OpnameDetailDrawer } from "./OpnameDetailDrawer";

type OpnameRow = StockOpnameDto & Record<string, unknown>;

function monthStartIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function StockOpnamesTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const canPost = activeRole === "OWNER" || activeRole === "ADMIN_OUTLET";

  const [dateFrom, setDateFrom] = useState(monthStartIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const [detailTarget, setDetailTarget] = useState<StockOpnameDto | null>(null);
  const [postTarget, setPostTarget] = useState<StockOpnameDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const opnamesQuery = useQuery({
    queryKey: ["inventory", "opnames", activeTenantId],
    queryFn: () => listStockOpnames({ page: 1, per_page: 100 }),
    enabled: Boolean(activeTenantId),
  });

  const wasteQuery = useQuery({
    queryKey: ["inventory", "waste-analytics", activeTenantId, dateFrom, dateTo],
    queryFn: () => getWasteAnalytics({ date_from: dateFrom, date_to: dateTo }),
    enabled: Boolean(activeTenantId && canPost),
  });

  const postMut = useMutation({
    mutationFn: (id: string) => postStockOpname(id),
    onSuccess: () => {
      setPostTarget(null);
      setFeedback({
        kind: "success",
        text: "Stock opname berhasil diposting dan saldo lot diperbarui.",
      });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
    },
    onError: (err) => {
      setPostTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal memposting penyesuaian stock opname.",
      });
    },
  });

  const rows = (opnamesQuery.data?.data ?? []) as OpnameRow[];
  const waste = wasteQuery.data?.data;

  const filterChips = useMemo(() => {
    const draftCnt = rows.filter((r) => r.status === "DRAFT").length;
    const postedCnt = rows.filter((r) => r.status === "POSTED").length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: rows.length, predicate: () => true },
      ...(draftCnt > 0
        ? [{ id: "DRAFT", label_id: "Draf", label_en: "Draft", count: draftCnt, predicate: (r: OpnameRow) => r.status === "DRAFT" }]
        : []),
      ...(postedCnt > 0
        ? [{ id: "POSTED", label_id: "Diposting", label_en: "Posted", count: postedCnt, predicate: (r: OpnameRow) => r.status === "POSTED" }]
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
        const val = Number(row.total_variance_value);
        return (
          <div className="flex items-center justify-end gap-1">
            <span
              className={`font-mono text-xs font-bold tabular-nums ${
                val < 0 ? "text-[var(--danger-fg)]" : val > 0 ? "text-[var(--success-fg)]" : "text-[var(--text-muted)]"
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
          {canPost ? (
            <div className="space-y-2.5">
              <SurfaceCard className="space-y-2.5 p-3.5">
                <p className="text-xs font-bold text-[var(--text)]">Periode Analitik Waste</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <input
                    id="waste-from"
                    aria-label="Dari Tanggal"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[11px] tabular-nums"
                  />
                  <input
                    id="waste-to"
                    aria-label="Sampai Tanggal"
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[11px] tabular-nums"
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
              <StatCard label="Total Sesi Opname" value={rows.length} tone="neutral" loading={opnamesQuery.isLoading} />
              <StatCard label="Menunggu Posting" value={rows.filter((r) => r.status === "DRAFT").length} tone="warning" loading={opnamesQuery.isLoading} />
            </div>
          )}

          <ContextualGuideBanner
            storageKey="opnames-waste"
            title="Apa itu Stock Opname & Waste?"
            summary="Pemeriksaan fisik stok gudang/chiller untuk mencocokkan angka sistem dengan kondisi asli di lapangan."
            compact
            defaultOpen
            items={[
              { term: "Draf vs Diposting", description: "Draf belum mengubah stok. Klik Posting agar saldo lot diperbarui." },
              { term: "Write-Off & Susut", description: "Kerugian bahan kedaluwarsa, dibuang, atau selisih kurang opname." },
              { term: "Batch Gagal", description: "Nilai bahan batch produksi dengan hasil 0 produk layak jual." },
            ]}
          />
        </>
      }
    >
      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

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
          if (canPost) void wasteQuery.refetch();
        }}
        actions={(row) => (
          <RowActions
            onView={() => setDetailTarget(row)}
            viewLabel="Lihat detail sesi opname"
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
        onClose={() => setDetailTarget(null)}
        onRequestPost={(row) => setPostTarget(row)}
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
          if (postTarget) postMut.mutate(postTarget.id);
        }}
      />
    </InventoryTabLayout>
  );
}
