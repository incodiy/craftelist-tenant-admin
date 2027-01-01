"use client";

import Link from "next/link";
import {
  AlertTriangle,
  FileText,
  formatIdr,
  RotateCcw,
  StatCard,
  StatusBadge,
  Wallet,
} from "@craftelist/ui/primitives";
import type { CraftTableProps } from "@craftelist/ui/table";
import { getEntryKindLabel, getSourceModuleLink } from "@/lib/cash-ledger-utils";
import type { CashLedgerEntryDto, CashLedgerSummaryDto } from "@/lib/f7-api";

export type CashTableRow = CashLedgerEntryDto & Record<string, unknown>;

export function CashLedgerKpiRow({ summary }: { summary: CashLedgerSummaryDto }) {
  return (
    <div
      className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${summary.personal_visible ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}
    >
      <StatCard
        label="Kas Masuk Bisnis"
        value={formatIdr(summary.total_in_biz)}
        subtitle="Modal, DP & kas masuk bisnis"
        icon={<Wallet className="h-4 w-4" />}
        tone="success"
      />
      <StatCard
        label="Kas Keluar Bisnis"
        value={formatIdr(summary.total_out_biz)}
        subtitle="Termasuk supplier, CapEx & gaji (≠ beban P&L)"
        icon={<AlertTriangle className="h-4 w-4" />}
        tone="danger"
      />
      <StatCard
        label="Arus Kas Bersih"
        value={formatIdr(summary.net_cash_biz)}
        subtitle={`${summary.total_entries} entri · ${summary.reversed_count} terkait balik`}
        icon={<Wallet className="h-4 w-4" />}
        tone={Number(summary.net_cash_biz) >= 0 ? "info" : "warning"}
      />
      <StatCard
        label="Beban OpEx P&L"
        value={formatIdr(summary.opex_pnl_net)}
        subtitle={`Payroll neto: ${formatIdr(summary.payroll_pnl_net)}`}
        icon={<RotateCcw className="h-4 w-4" />}
        tone="primary"
      />
      {summary.personal_visible && summary.personal_out_net !== null && summary.personal_out_net !== undefined ? (
        <StatCard
          label="Kas Pribadi (Di Luar P&L)"
          value={formatIdr(summary.personal_out_net)}
          subtitle="Eksklusif OWNER · terisolasi"
          icon={<Wallet className="h-4 w-4" />}
          tone="warning"
        />
      ) : null}
    </div>
  );
}

export const CASH_LEDGER_COLUMNS: CraftTableProps<CashTableRow>["columns"] = [
  {
    key: "occurred_at",
    label_id: "Tanggal",
    label_en: "Date",
    sortable: true,
    render: (val: unknown) => (
      <span className="whitespace-nowrap font-mono text-xs tabular-nums text-[var(--text)]">
        {new Date(String(val)).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
      </span>
    ),
  },
  {
    key: "outlet_name",
    label_id: "Cabang",
    label_en: "Outlet",
    render: (val: unknown) => (
      <span className="text-xs text-[var(--text-muted)]">{val ? String(val) : "Pusat"}</span>
    ),
  },
  {
    key: "allocation",
    label_id: "Alokasi",
    label_en: "Allocation",
    sortable: true,
    render: (val: unknown) => {
      const alloc = String(val);
      return (
        <StatusBadge
          label={alloc === "BISNIS" ? "Kas Bisnis" : "Pribadi · Di Luar P&L"}
          tone={alloc === "BISNIS" ? "success" : "neutral"}
          dot
        />
      );
    },
  },
  {
    key: "entry_kind",
    label_id: "Jenis & Kategori",
    label_en: "Kind & Category",
    sortable: true,
    render: (_val: unknown, row: CashTableRow) => {
      const src = getSourceModuleLink(row.ref_table);
      return (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text)]">{getEntryKindLabel(row.entry_kind)}</span>
            {row.is_reversed ? <StatusBadge label="Dibalik" tone="warning" /> : null}
            {row.reversal_of_id ? <StatusBadge label="Pembalik" tone="info" /> : null}
            {row.proof_asset_id ? <FileText className="h-3.5 w-3.5 text-[var(--primary)]" aria-label="Ada bukti struk" /> : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <span>{row.expense_category_name ?? "Tanpa kategori"}</span>
            {src ? (
              <Link
                href={src.href}
                onClick={(e) => e.stopPropagation()}
                className="font-semibold text-[var(--primary)] hover:underline"
              >
                · {src.label}
              </Link>
            ) : null}
          </div>
        </div>
      );
    },
  },
  {
    key: "amount",
    label_id: "Nominal",
    label_en: "Amount",
    sortable: true,
    align: "right",
    render: (val: unknown, row: CashTableRow) => {
      const isIn = row.direction === "IN";
      return (
        <span
          className={`whitespace-nowrap font-mono text-xs font-bold tabular-nums ${
            row.is_reversed
              ? "text-[var(--text-muted)] line-through"
              : isIn
                ? "text-[var(--success-fg)]"
                : "text-[var(--danger-fg)]"
          }`}
        >
          {isIn ? "+" : "-"} {formatIdr(String(val))}
        </span>
      );
    },
  },
  {
    key: "notes",
    label_id: "Catatan",
    label_en: "Notes",
    render: (val: unknown) => (
      <span className="line-clamp-2 max-w-[240px] text-xs text-[var(--text-muted)]">
        {val ? String(val) : "—"}
      </span>
    ),
  },
];
