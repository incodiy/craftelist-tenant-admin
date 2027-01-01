"use client";

import { CraftDateInput, CraftSelect, ErrorState, SurfaceCard } from "@craftelist/ui/primitives";
import {
  ALL_CASH_ENTRY_KINDS,
  getEntryKindLabel,
  type CashDatePreset,
} from "@/lib/cash-ledger-utils";

export interface ExpenseCategoryOption {
  id: string;
  code: string;
  name: string;
  default_allocation: string;
}

const PRESETS: { id: CashDatePreset; label: string }[] = [
  { id: "7d", label: "7 Hr" },
  { id: "30d", label: "30 Hr" },
  { id: "month", label: "Bulan Ini" },
  { id: "90d", label: "90 Hr" },
  { id: "all", label: "Semua" },
];

export function CashLedgerFilterBar({
  isOwner,
  searchInput,
  onSearchChange,
  allocFilter,
  onAllocChange,
  dirFilter,
  onDirChange,
  kindFilter,
  onKindChange,
  categoryFilter,
  onCategoryChange,
  categories,
  categoriesError,
  onRetryCategories,
  datePreset,
  onPresetChange,
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  includeReversed,
  onIncludeReversedChange,
  onResetFilters,
}: {
  isOwner: boolean;
  searchInput: string;
  onSearchChange: (v: string) => void;
  allocFilter: "" | "BISNIS" | "PRIBADI";
  onAllocChange: (v: "" | "BISNIS" | "PRIBADI") => void;
  dirFilter: "" | "IN" | "OUT";
  onDirChange: (v: "" | "IN" | "OUT") => void;
  kindFilter: string;
  onKindChange: (v: string) => void;
  categoryFilter: string;
  onCategoryChange: (v: string) => void;
  categories: ExpenseCategoryOption[];
  categoriesError: string | null;
  onRetryCategories: () => void;
  datePreset: CashDatePreset;
  onPresetChange: (p: CashDatePreset) => void;
  dateFrom: string;
  dateTo: string;
  onDateFromChange: (v: string) => void;
  onDateToChange: (v: string) => void;
  includeReversed: boolean;
  onIncludeReversedChange: (v: boolean) => void;
  onResetFilters: () => void;
}) {
  return (
    <SurfaceCard className="space-y-3 p-4">
      {categoriesError ? (
        <ErrorState message={`Gagal memuat kategori biaya: ${categoriesError}`} onRetry={onRetryCategories} />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter Alokasi Kas">
          {(isOwner ? (["", "BISNIS", "PRIBADI"] as const) : (["BISNIS"] as const)).map((alloc) => {
            const active = allocFilter === alloc;
            const label = alloc === "" ? "Semua Alokasi" : alloc === "BISNIS" ? "Kas Bisnis" : "Kas Pribadi";
            return (
              <button
                key={alloc || "ALL"}
                type="button"
                onClick={() => onAllocChange(alloc)}
                className={`min-h-8 cursor-pointer rounded-full border px-3 text-xs font-semibold transition ${
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPresetChange(p.id)}
              className={`min-h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-medium transition ${
                datePreset === p.id
                  ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari catatan, kategori, modul..."
          aria-label="Cari buku kas"
          className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none lg:col-span-2"
        />
        <CraftSelect
          id="cash-dir-filter"
          value={dirFilter}
          onChange={(v) => onDirChange(v as "" | "IN" | "OUT")}
          options={[
            { value: "", label: "Semua Arah" },
            { value: "IN", label: "Kas Masuk" },
            { value: "OUT", label: "Kas Keluar" },
          ]}
        />
        <CraftSelect
          id="cash-kind-filter"
          value={kindFilter}
          onChange={onKindChange}
          options={[
            { value: "", label: "Semua Jenis" },
            ...ALL_CASH_ENTRY_KINDS.map((k) => ({ value: k, label: getEntryKindLabel(k) })),
          ]}
        />
        <CraftSelect
          id="cash-cat-filter"
          value={categoryFilter}
          onChange={onCategoryChange}
          options={[
            { value: "", label: "Semua Kategori" },
            ...categories.map((c) => ({
              value: c.id,
              label: `${c.name}${c.default_allocation === "PRIBADI" ? " (Pribadi)" : ""}`,
            })),
          ]}
        />
        <button
          type="button"
          onClick={onResetFilters}
          className="min-h-10 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-muted)] transition hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
        >
          Reset Filter
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-nowrap items-center gap-2">
          <div className="w-40 shrink-0">
            <CraftDateInput
              id="cash-date-from"
              ariaLabel="Dari Tanggal"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={onDateFromChange}
            />
          </div>
          <span className="shrink-0 text-xs text-[var(--text-muted)]">s.d.</span>
          <div className="w-40 shrink-0">
            <CraftDateInput
              id="cash-date-to"
              ariaLabel="Sampai Tanggal"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={onDateToChange}
            />
          </div>
        </div>

        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
          <input
            type="checkbox"
            checked={includeReversed}
            onChange={(e) => onIncludeReversedChange(e.target.checked)}
            className="h-4 w-4 shrink-0 rounded accent-[var(--primary)]"
          />
          Tampilkan entri yang sudah dibalik &amp; pembaliknya
        </label>
      </div>
    </SurfaceCard>
  );
}
