"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  formatIdr,
  Plus,
  RowActions,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { FinancePaginationBar } from "@/features/finance/FinancePaginationBar";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listJournals, type JournalEntryDto } from "@/lib/finance-gl-api";
import {
  GL_ENTRY_SOURCE_LABELS,
  glSourceLabel,
  glStatusMeta,
} from "@/lib/gl-utils";

type JeRow = JournalEntryDto & Record<string, unknown>;

const SOURCE_FILTER_OPTIONS = [
  { value: "", label: "Semua Sumber" },
  ...Object.entries(GL_ENTRY_SOURCE_LABELS).map(([value, label]) => ({ value, label })),
];

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: "DRAFT", label: "Draf" },
  { value: "POSTED", label: "Terposting" },
  { value: "REVERSED", label: "Dibalik" },
];

export function GlJournalsPanel({
  auth,
  outletId,
  enabled,
  canManage,
  postingId,
  onView,
  onPostDraft,
  onDeleteDraft,
  onOpenReverse,
}: {
  auth: TenantAuthOptions;
  outletId: string | null;
  enabled: boolean;
  canManage: boolean;
  postingId: string | null;
  onView: (je: JournalEntryDto) => void;
  onPostDraft: (je: JournalEntryDto) => void;
  onDeleteDraft: (je: JournalEntryDto) => void;
  onOpenReverse: (je: JournalEntryDto) => void;
}) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [status, setStatus] = useState("");
  const [entrySource, setEntrySource] = useState("");
  const [search, setSearch] = useState("");

  const jeQ = useQuery({
    queryKey: [
      "fin-gl",
      "journals",
      auth.tenantId,
      outletId ?? "all",
      page,
      perPage,
      dateFrom,
      dateTo,
      status,
      entrySource,
      search.trim(),
    ],
    queryFn: () =>
      listJournals(auth, {
        page,
        per_page: perPage,
        outlet_id: outletId,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        status: status || undefined,
        entry_source: entrySource || undefined,
        search: search.trim() || undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId && enabled),
  });

  const rows = jeQ.data?.data ?? [];
  const meta = jeQ.data?.meta;

  const resetFilters = () => {
    setDateFrom("");
    setDateTo("");
    setStatus("");
    setEntrySource("");
    setSearch("");
    setPage(1);
  };

  const hasFilter = Boolean(dateFrom || dateTo || status || entrySource || search.trim());

  const jeCols: CraftTableProps<JeRow>["columns"] = [
    {
      key: "entry_no",
      label_id: "No. Jurnal",
      label_en: "No",
      render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
    },
    {
      key: "entry_date",
      label_id: "Tanggal",
      label_en: "Date",
      render: (v) => <span className="font-mono text-xs tabular-nums">{String(v)}</span>,
    },
    {
      key: "entry_source",
      label_id: "Sumber",
      label_en: "Source",
      render: (v) => <StatusBadge label={glSourceLabel(String(v))} tone="info" />,
    },
    {
      key: "description",
      label_id: "Keterangan",
      label_en: "Desc",
      render: (v, r) => (
        <div className="max-w-xs">
          <p className="truncate text-xs font-medium text-[var(--text)]">{String(v)}</p>
          {r.created_by_name ? (
            <p className="truncate text-[10px] text-[var(--text-muted)]">Oleh: {r.created_by_name}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "total_amount",
      label_id: "Total",
      label_en: "Total",
      align: "right",
      render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v ?? "0"))}</span>,
    },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      render: (v) => {
        const m = glStatusMeta(String(v));
        return <StatusBadge label={m.label} tone={m.tone} dot />;
      },
    },
  ];

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">Daftar Jurnal Buku Besar</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Jurnal berstatus Terposting bersifat immutable (append-only). Koreksi wajib melalui jurnal pembalik.
            </p>
          </div>
          {canManage ? (
            <Link
              href="/finance/gl/journals/create"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
            >
              <Plus className="h-4 w-4" /> Buat Jurnal Manual
            </Link>
          ) : null}
        </div>

        <div className="grid gap-3 md:grid-cols-6 md:items-end">
          <label className="space-y-1 text-xs md:col-span-2">
            <span className="font-semibold text-[var(--text-muted)]">Cari Nomor / Keterangan</span>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Mis. JE-2026 atau setoran modal"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
            />
          </label>
          <CraftSelect
            id="je-flt-status"
            label="Status"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={STATUS_FILTER_OPTIONS}
          />
          <CraftSelect
            id="je-flt-source"
            label="Sumber"
            value={entrySource}
            onChange={(v) => {
              setEntrySource(v);
              setPage(1);
            }}
            options={SOURCE_FILTER_OPTIONS}
          />
          <div className="space-y-1 text-xs">
            <label htmlFor="je-from" className="block font-semibold text-[var(--text-muted)]">Dari</label>
            <CraftDateInput
              id="je-from"
              value={dateFrom}
              onChange={(v) => {
                setDateFrom(v);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-1 text-xs">
            <label htmlFor="je-to" className="block font-semibold text-[var(--text-muted)]">s.d.</label>
            <CraftDateInput
              id="je-to"
              value={dateTo}
              onChange={(v) => {
                setDateTo(v);
                setPage(1);
              }}
            />
          </div>
        </div>
        {hasFilter ? (
          <div className="flex justify-end">
            <ActionButton type="button" variant="secondary" onClick={resetFilters}>
              Reset Filter
            </ActionButton>
          </div>
        ) : null}
      </SurfaceCard>

      {jeQ.isError ? (
        <ErrorState message={jeQ.error.message} onRetry={() => void jeQ.refetch()} />
      ) : null}

      <CraftTable<JeRow>
        tableId="fin-gl-journals"
        tier="enterprise"
        language="id"
        data={rows as JeRow[]}
        columns={jeCols}
        isLoading={jeQ.isLoading}
        emptyMessage="Belum ada jurnal sesuai filter aktif."
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        onRowClick={(r) => onView(r)}
        onRefresh={() => void jeQ.refetch()}
        actions={(r) => (
          <RowActions
            onView={() => onView(r)}
            viewLabel={`Lihat baris Dr/Cr ${r.entry_no}`}
            onDelete={canManage && r.status === "DRAFT" ? () => onDeleteDraft(r) : undefined}
            deleteLabel={`Hapus draf ${r.entry_no}`}
            primaryAction={
              canManage && r.status === "DRAFT" ? (
                <ActionButton
                  variant="secondary"
                  disabled={postingId === r.id}
                  onClick={() => onPostDraft(r)}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  {postingId === r.id ? "..." : "Posting"}
                </ActionButton>
              ) : canManage && r.status === "POSTED" ? (
                <ActionButton
                  variant="secondary"
                  onClick={() => onOpenReverse(r)}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  Reversal
                </ActionButton>
              ) : null
            }
          />
        )}
      />

      {meta ? (
        <FinancePaginationBar
          idPrefix="fin-gl-je"
          unitLabel="jurnal"
          page={meta.current_page}
          perPage={meta.per_page}
          total={meta.total}
          onPageChange={setPage}
          onPerPageChange={setPerPage}
        />
      ) : null}
    </div>
  );
}
