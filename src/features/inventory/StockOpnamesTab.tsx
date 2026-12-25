"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ErrorState,
  formatIdr,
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
import { OPNAME_STATUS_META, type FeedbackState } from "./inventory-labels";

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

  const columns: CraftTableProps<OpnameRow>["columns"] = [
    {
      key: "opname_code",
      label_id: "Kode Opname",
      label_en: "Code",
      sortable: true,
      render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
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
      label_id: "Rincian Lot & Selisih",
      label_en: "Lines",
      render: (_v: unknown, row: OpnameRow) => (
        <div className="space-y-0.5 text-xs">
          {row.lines.map((ln) => (
            <div key={ln.id} className="font-mono tabular-nums">
              {ln.lot_code} ({ln.item_name}): sis {ln.system_qty} → fisik {ln.counted_qty} (Δ {ln.variance_qty})
            </div>
          ))}
        </div>
      ),
    },
  ];

  const rows = (opnamesQuery.data?.data ?? []) as OpnameRow[];
  const waste = wasteQuery.data?.data;

  return (
    <div className="space-y-5">
      {canPost ? (
        <SurfaceCard className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">Analitik Waste &amp; Spoilage</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Agregasi tunggal dari write-off lot, susut opname, dan batch produksi gagal.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label htmlFor="waste-from" className="sr-only">
                Dari Tanggal
              </label>
              <input
                id="waste-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="min-h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono tabular-nums"
              />
              <span className="text-[var(--text-muted)]">s.d.</span>
              <label htmlFor="waste-to" className="sr-only">
                Sampai Tanggal
              </label>
              <input
                id="waste-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="min-h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono tabular-nums"
              />
            </div>
          </div>

          {wasteQuery.isError ? (
            <ErrorState message={wasteQuery.error.message} onRetry={() => void wasteQuery.refetch()} />
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-3">
                <StatCard
                  label="Total Waste & Spoilage"
                  value={formatIdr(waste?.total_waste_value ?? "0")}
                  tone="danger"
                  loading={wasteQuery.isLoading}
                />
                <StatCard
                  label="Write-Off & Susut Opname"
                  value={formatIdr(waste?.lot_write_off_value ?? "0")}
                  tone="warning"
                  loading={wasteQuery.isLoading}
                />
                <StatCard
                  label="Batch Produksi Gagal"
                  value={formatIdr(waste?.batch_failure_value ?? "0")}
                  tone="neutral"
                  loading={wasteQuery.isLoading}
                />
              </div>
              {waste && waste.by_reason.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  {waste.by_reason.map((br, i) => (
                    <span
                      key={`${br.reason_name}-${i}`}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3 py-1 font-mono tabular-nums"
                    >
                      {br.reason_name}: {formatIdr(br.total_value)} ({br.incident_count}×)
                    </span>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </SurfaceCard>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Daftar Sesi Stock Opname</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Hitung fisik berkala dan posting penyesuaian saldo lot secara atomik.
          </p>
        </div>
        <Link
          href="/inventory/opnames/create"
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
        >
          + Sesi Opname Baru
        </Link>
      </div>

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
        searchPlaceholder="Cari kode opname..."
        emptyMessage="Belum ada sesi stock opname. Klik + Sesi Opname Baru untuk mulai."
        enableExport
        exportFilename="craftelist-stock-opnames"
        enableColumnToggle
        onRefresh={() => {
          void opnamesQuery.refetch();
          if (canPost) void wasteQuery.refetch();
        }}
        actions={(row) =>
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
    </div>
  );
}
