"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ActionButton,
  CraftDateInput,
  ErrorState,
  formatIdr,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { fetchInventoryRefs } from "@/lib/f6a-api";
import { listReceivablesV2, type ReceivableItemDto } from "@/lib/payables-ar-api";
import {
  formatDaysOverdueLabel,
  getAgingBucketLabel,
  getReceivableStatusMeta,
} from "@/lib/payables-ar-utils";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "@/features/inventory/inventory-labels";
import {
  ReceivableDetailDrawer,
  ReceivableEditDrawer,
  ReceivablePaymentDrawer,
} from "./ReceivableDrawers";
import { FinancePaginationBar } from "../FinancePaginationBar";

type ArRow = ReceivableItemDto & Record<string, unknown>;

export function ReceivablesPanel({
  todayIso,
  canManage,
  canReverse,
  initialBucket,
  onClearBucket,
  onFeedback,
}: {
  todayIso: string;
  canManage: boolean;
  canReverse: boolean;
  initialBucket: string;
  onClearBucket: () => void;
  onFeedback: (fb: FeedbackState) => void;
}) {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const { activeOutletId, outletIdParam } = useActiveOutlet();

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [includeSettled, setIncludeSettled] = useState(false);
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [payTarget, setPayTarget] = useState<ReceivableItemDto | null>(null);
  const [editTarget, setEditTarget] = useState<ReceivableItemDto | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const refsQ = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId && canManage),
  });

  const q = useQuery({
    queryKey: [
      "payables-ar", "ar-list", activeTenantId, activeOutletId ?? "all",
      page, perPage, search, overdueOnly, includeSettled, initialBucket, dueFrom, dueTo,
    ],
    queryFn: () =>
      listReceivablesV2({
        page, per_page: perPage, outlet_id: outletIdParam,
        search: search || undefined,
        overdue_only: overdueOnly || undefined,
        include_settled: includeSettled,
        aging_bucket: initialBucket || undefined,
        due_from: dueFrom || undefined,
        due_to: dueTo || undefined,
      }),
    enabled: Boolean(activeTenantId),
  });

  const rows = (q.data?.data ?? []) as ArRow[];
  const total = q.data?.meta?.total ?? rows.length;

  const columns: CraftTableProps<ArRow>["columns"] = [
    {
      key: "invoice_no",
      label_id: "Invoice & Klien B2B",
      label_en: "Invoice",
      sortable: true,
      render: (_v, row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.invoice_no}</p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            {row.customer_name}{row.outlet_name ? ` · ${row.outlet_name}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "due_date",
      label_id: "Jatuh Tempo",
      label_en: "Due",
      sortable: true,
      render: (_v, row) => (
        <div className="flex flex-col items-start gap-1 font-mono text-xs tabular-nums">
          <span>{row.due_date}</span>
          {row.status !== "PAID" && row.status !== "WRITTEN_OFF" ? (
            <StatusBadge
              label={formatDaysOverdueLabel(row.days_overdue, row.due_date)}
              tone={row.is_overdue ? "danger" : "neutral"}
            />
          ) : null}
        </div>
      ),
    },
    {
      key: "effective_status",
      label_id: "Status",
      label_en: "Status",
      render: (val) => {
        const m = getReceivableStatusMeta(String(val));
        return <StatusBadge label={m.label} tone={m.tone} dot />;
      },
    },
    {
      key: "balance_due",
      label_id: "Sisa Piutang / Total",
      label_en: "Balance",
      align: "right",
      render: (_v, row) => (
        <div className="text-right font-mono tabular-nums">
          <p className="text-xs font-bold text-[var(--text)]">{formatIdr(row.balance_due)}</p>
          <p className="text-[11px] text-[var(--text-muted)]">dari {formatIdr(row.total_amount)}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {refsQ.isError ? <ErrorState message={`Gagal memuat metode bayar: ${refsQ.error.message}`} onRetry={() => void refsQ.refetch()} /> : null}
      <SurfaceCard className="space-y-3 p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <input type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Cari No. Invoice, klien B2B, catatan..." className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs lg:col-span-3" />
          <button
            type="button"
            onClick={() => {
              setSearchInput(""); setSearch(""); setOverdueOnly(false);
              setIncludeSettled(false); setDueFrom(""); setDueTo(""); onClearBucket(); setPage(1);
            }}
            className="min-h-10 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
          >
            Reset Filter
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-nowrap items-center gap-2">
            <div className="w-40 shrink-0"><CraftDateInput id="ar-due-from" ariaLabel="Jatuh Tempo Dari" value={dueFrom} max={dueTo || undefined} onChange={(v) => { setDueFrom(v); setPage(1); }} /></div>
            <span className="shrink-0 text-xs text-[var(--text-muted)]">s.d.</span>
            <div className="w-40 shrink-0"><CraftDateInput id="ar-due-to" ariaLabel="Jatuh Tempo Sampai" value={dueTo} min={dueFrom || undefined} onChange={(v) => { setDueTo(v); setPage(1); }} /></div>
            {initialBucket ? (
              <button type="button" onClick={onClearBucket} className="cursor-pointer rounded-full border border-[var(--primary)] bg-[var(--primary)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
                Umur: {getAgingBucketLabel(initialBucket)} ×
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" checked={overdueOnly} onChange={(e) => { setOverdueOnly(e.target.checked); setPage(1); }} className="h-4 w-4 shrink-0 accent-[var(--primary)]" />
              Hanya lewat jatuh tempo
            </label>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" checked={includeSettled} onChange={(e) => { setIncludeSettled(e.target.checked); setPage(1); }} className="h-4 w-4 shrink-0 accent-[var(--primary)]" />
              Tampilkan Lunas &amp; Hapus Buku
            </label>
          </div>
        </div>
      </SurfaceCard>

      {q.isError ? <ErrorState message={q.error.message} onRetry={() => void q.refetch()} /> : null}
      <CraftTable<ArRow>
        tableId="finance-ar-receivables-v2"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        isLoading={q.isLoading}
        emptyMessage="Belum ada invoice piutang B2B pada filter ini."
        enableExport
        exportFilename="craftelist-piutang-b2b"
        enableColumnToggle
        enableFilterChips={false}
        enableSavedViews={false}
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        onRowClick={(row) => setDetailId(row.id)}
        onRefresh={() => { void q.refetch(); void qc.invalidateQueries({ queryKey: ["payables-ar"] }); }}
        actions={(r) => {
          const locked = r.status === "PAID" || r.status === "WRITTEN_OFF";
          return (
            <RowActions
              onView={() => setDetailId(r.id)}
              viewLabel={`Detail ${r.invoice_no}`}
              onEdit={canManage ? () => setEditTarget(r) : undefined}
              editLabel={`Edit ${r.invoice_no}`}
              editDisabled={locked}
              editDisabledReason="Piutang sudah lunas / dihapusbukukan"
              primaryAction={
                canManage && !locked ? (
                  <ActionButton type="button" onClick={() => setPayTarget(r)} className="h-8 rounded-lg px-2.5 text-[11px]">
                    Bayar
                  </ActionButton>
                ) : null
              }
            />
          );
        }}
      />
      <FinancePaginationBar
        idPrefix="ar"
        total={total}
        unitLabel="invoice"
        page={page}
        perPage={perPage}
        onPageChange={setPage}
        onPerPageChange={setPerPage}
      />

      <ReceivableDetailDrawer receivableId={detailId} canReverse={canReverse} onClose={() => setDetailId(null)} onSuccess={(msg) => onFeedback({ kind: "success", text: msg })} />
      <ReceivablePaymentDrawer receivable={payTarget} paymentMethods={refsQ.data?.paymentMethods ?? []} todayIso={todayIso} onClose={() => setPayTarget(null)} onSuccess={(msg) => onFeedback({ kind: "success", text: msg })} />
      <ReceivableEditDrawer receivable={editTarget} onClose={() => setEditTarget(null)} onSuccess={(msg) => onFeedback({ kind: "success", text: msg })} />
    </div>
  );
}
