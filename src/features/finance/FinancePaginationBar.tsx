"use client";

import { CraftSelect } from "@craftelist/ui/primitives";

export function FinancePaginationBar({
  idPrefix,
  total,
  unitLabel = "entri",
  page,
  perPage,
  onPageChange,
  onPerPageChange,
}: {
  idPrefix: string;
  total: number;
  unitLabel?: string;
  page: number;
  perPage: number;
  onPageChange: (next: number) => void;
  onPerPageChange: (next: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, perPage)));
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
      <div className="flex items-center gap-2">
        <span className="font-mono tabular-nums">
          Total: {total} {unitLabel}
        </span>
        <CraftSelect
          id={`${idPrefix}-per-page`}
          value={String(perPage)}
          onChange={(v) => {
            onPageChange(1);
            onPerPageChange(Number(v) || 20);
          }}
          className="w-28"
          options={[
            { value: "10", label: "10 / hal" },
            { value: "20", label: "20 / hal" },
            { value: "50", label: "50 / hal" },
            { value: "100", label: "100 / hal" },
          ]}
        />
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="min-h-8 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition hover:border-[var(--primary)]/50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Sebelumnya
        </button>
        <span className="font-mono tabular-nums">
          Halaman {page} dari {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="min-h-8 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition hover:border-[var(--primary)]/50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
