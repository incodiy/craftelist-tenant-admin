"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatIdr } from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useState, type FormEvent } from "react";
import {
  createCashLedgerEntry,
  listCashLedger,
  type CashLedgerEntryDto,
  type CreateCashLedgerRequest,
} from "../../lib/f7-api";
import { useTenantContextStore } from "../../stores/tenant-context";

const ENTRY_KIND_OPTIONS: CreateCashLedgerRequest["entry_kind"][] = [
  "OPERATIONAL_EXPENSE",
  "OWNER_DRAW",
  "PO_DEPOSIT_LIABILITY",
  "SUPPLIER_PAYMENT",
  "REFUND_OUT",
  "CAPITAL_INJECTION",
  "CAPEX_OUT",
];

type CashTableRow = CashLedgerEntryDto & Record<string, unknown>;

const COLUMNS: CraftTableProps<CashTableRow>["columns"] = [
  {
    key: "occurred_at",
    label_id: "Tanggal",
    label_en: "Date",
    sortable: true,
    render: (val: unknown) =>
      new Date(String(val)).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
  },
  {
    key: "allocation",
    label_id: "Alokasi",
    label_en: "Allocation",
    sortable: true,
    render: (val: unknown) => {
      const alloc = String(val);
      return (
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            alloc === "BISNIS"
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          }`}
        >
          {alloc}
        </span>
      );
    },
  },
  {
    key: "direction",
    label_id: "Arah",
    label_en: "Direction",
    sortable: true,
    render: (val: unknown) => {
      const dir = String(val);
      return (
        <span className={dir === "IN" ? "font-medium text-emerald-700" : "font-medium text-red-700"}>
          {dir}
        </span>
      );
    },
  },
  { key: "entry_kind", label_id: "Jenis Entri", label_en: "Entry Kind", sortable: true },
  {
    key: "amount",
    label_id: "Nominal",
    label_en: "Amount",
    sortable: true,
    render: (val: unknown) => (
      <span className="font-mono tabular-nums">{formatIdr(String(val))}</span>
    ),
  },
  {
    key: "notes",
    label_id: "Catatan",
    label_en: "Notes",
    render: (val: unknown) => (val ? String(val) : "-"),
  },
];

export function CashLedgerTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const isOwner = activeRole === "OWNER";

  const [page, setPage] = useState(1);
  const [allocFilter, setAllocFilter] = useState<"" | "BISNIS" | "PRIBADI">(
    isOwner ? "" : "BISNIS",
  );
  const [showForm, setShowForm] = useState(false);

  // SP-07: allocation starts empty — user MUST explicitly pick BISNIS or PRIBADI.
  const [allocation, setAllocation] = useState<"" | "BISNIS" | "PRIBADI">("");
  const [direction, setDirection] = useState<"IN" | "OUT">("OUT");
  const [entryKind, setEntryKind] =
    useState<CreateCashLedgerRequest["entry_kind"]>("OPERATIONAL_EXPENSE");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const ledgerQuery = useQuery({
    queryKey: ["finance", "cash-ledger", activeTenantId, page, allocFilter],
    queryFn: () =>
      listCashLedger({
        page,
        per_page: 20,
        allocation: allocFilter === "" ? undefined : allocFilter,
      }),
    enabled: Boolean(activeTenantId),
  });

  const createMut = useMutation({
    mutationFn: (payload: CreateCashLedgerRequest) => createCashLedgerEntry(payload),
    onSuccess: () => {
      setShowForm(false);
      setAllocation("");
      setAmount("");
      setNotes("");
      setFormError(null);
      void qc.invalidateQueries({ queryKey: ["finance"] });
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan entri kas.");
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!allocation) {
      setFormError("Alokasi kas wajib dipilih: BISNIS atau PRIBADI (SP-07).");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setFormError("Nominal harus lebih besar dari 0.");
      return;
    }
    setFormError(null);
    createMut.mutate({
      allocation,
      direction,
      entry_kind: entryKind,
      amount: amount.trim(),
      occurred_at: new Date().toISOString(),
      notes: notes.trim() || undefined,
    });
  }

  const rows = (ledgerQuery.data?.data ?? []) as Array<
    CashLedgerEntryDto & Record<string, unknown>
  >;
  const total = ledgerQuery.data?.meta?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={allocFilter}
            onChange={(e) => {
              setPage(1);
              setAllocFilter(e.target.value as "" | "BISNIS" | "PRIBADI");
            }}
            className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] px-3 py-2 text-sm text-[var(--color-espresso-ink)]"
          >
            {isOwner ? <option value="">Semua Alokasi</option> : null}
            <option value="BISNIS">BISNIS</option>
            {isOwner ? <option value="PRIBADI">PRIBADI</option> : null}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-[var(--color-oven-terracotta)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          {showForm ? "Tutup Form" : "+ Catat Kas"}
        </button>
      </div>

      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4"
        >
          <div className="text-sm font-semibold text-[var(--color-espresso-ink)]">
            Catat Arus Kas Baru (Wajib Pilih Alokasi BISNIS / PRIBADI)
          </div>
          {formError ? (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {formError}
            </div>
          ) : null}
          <div className="grid gap-3 md:grid-cols-4">
            <select
              value={allocation}
              onChange={(e) => setAllocation(e.target.value as "" | "BISNIS" | "PRIBADI")}
              required
              className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-bg)] px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Alokasi (Wajib) --</option>
              <option value="BISNIS">BISNIS</option>
              {isOwner ? <option value="PRIBADI">PRIBADI</option> : null}
            </select>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as "IN" | "OUT")}
              className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-bg)] px-3 py-2 text-sm"
            >
              <option value="OUT">OUT (Keluar)</option>
              <option value="IN">IN (Masuk)</option>
            </select>
            <select
              value={entryKind}
              onChange={(e) =>
                setEntryKind(e.target.value as CreateCashLedgerRequest["entry_kind"])
              }
              className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-bg)] px-3 py-2 text-sm"
            >
              {ENTRY_KIND_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="Nominal (Rp)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-bg)] px-3 py-2 font-mono text-sm tabular-nums"
            />
          </div>
          <input
            type="text"
            placeholder="Catatan (mis. Gas oven 12kg / listrik produksi)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-bg)] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createMut.isPending}
            className="rounded-lg bg-[var(--color-oven-terracotta)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {createMut.isPending ? "Menyimpan..." : "Simpan Entri Kas"}
          </button>
        </form>
      ) : null}

      {ledgerQuery.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-[var(--color-warm-linen)]/60" />
      ) : ledgerQuery.isError ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <div className="mb-2">
            {ledgerQuery.error instanceof Error
              ? ledgerQuery.error.message
              : "Gagal memuat buku kas."}
          </div>
          <button
            type="button"
            onClick={() => void ledgerQuery.refetch()}
            className="rounded-lg border border-red-400 px-3 py-1.5 text-xs font-medium"
          >
            Coba Lagi
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-8 text-center text-sm text-[var(--color-espresso-muted)]">
          Belum ada entri buku kas pada filter ini.
        </div>
      ) : (
        <div className="space-y-3">
          <CraftTable<CashTableRow>
            tableId="tenant-cash-ledger"
            tier="enterprise"
            language="id"
            data={rows}
            columns={COLUMNS}
            isLoading={ledgerQuery.isLoading}
            searchPlaceholder="Cari jenis entri atau catatan kas..."
            emptyMessage="Belum ada entri buku kas pada filter ini."
          />
          <div className="flex items-center justify-between text-xs text-[var(--color-espresso-muted)]">
            <span>Total entri: {total}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[var(--color-border-subtle)] px-3 py-1 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span>Halaman {page}</span>
              <button
                type="button"
                disabled={page * 20 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-[var(--color-border-subtle)] px-3 py-1 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
