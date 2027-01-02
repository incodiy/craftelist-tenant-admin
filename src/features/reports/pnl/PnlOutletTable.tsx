"use client";

import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIdr, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import type { PnlAnalyticsDto } from "@/lib/f7-api";
import { fmtAxisShort, formatPct } from "@/lib/pnl-utils";

type OutletRow = PnlAnalyticsDto["by_outlet"][number] & Record<string, unknown>;

export function PnlOutletTable({
  analytics,
  onSelectOutlet,
}: {
  analytics: PnlAnalyticsDto;
  onSelectOutlet?: (outletId: string) => void;
}) {
  const rows = analytics.by_outlet as OutletRow[];
  const cols: CraftTableProps<OutletRow>["columns"] = [
    {
      key: "outlet_name",
      label_id: "Cabang",
      label_en: "Outlet",
      sortable: true,
      render: (_v, r) => (
        <div>
          <p className="text-xs font-bold text-[var(--text)]">{r.outlet_name}</p>
          <p className="font-mono text-[10px] text-[var(--text-muted)]">{r.outlet_code} · {r.orders_count} pesanan</p>
        </div>
      ),
    },
    {
      key: "net_revenue",
      label_id: "Omzet Bersih",
      label_en: "Net Rev",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span>,
    },
    {
      key: "direct_cogs",
      label_id: "Direct COGS",
      label_en: "COGS",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">{formatIdr(String(v))}</span>,
    },
    {
      key: "gross_profit",
      label_id: "Laba Kotor",
      label_en: "Gross",
      align: "right",
      render: (v) => <span className="font-mono text-xs font-semibold tabular-nums text-[var(--success-fg)]">{formatIdr(String(v))}</span>,
    },
    {
      key: "operating_expenses",
      label_id: "Beban Usaha",
      label_en: "Expenses",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums text-[var(--danger-fg)]">{formatIdr(String(v))}</span>,
    },
    {
      key: "net_profit",
      label_id: "Laba Bersih",
      label_en: "Net",
      align: "right",
      render: (_v, r) => {
        const neg = Number(r.net_profit) < 0;
        return (
          <StatusBadge
            label={formatIdr(r.net_profit)}
            tone={neg ? "danger" : "success"}
          />
        );
      },
    },
    {
      key: "net_margin_pct",
      label_id: "Margin",
      label_en: "Margin",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatPct(v as string | null)}</span>,
    },
  ];

  return (
    <CraftTable<OutletRow>
      tableId="reports-pnl-by-outlet"
      tier="enterprise"
      language="id"
      data={rows}
      columns={cols}
      emptyMessage="Belum ada data cabang untuk filter ini."
      enableExport
      exportFilename="craftelist-pnl-per-cabang"
      enableRowDuplicate={false}
      enableAuditDrawer={false}
      enableFilterChips={false}
      enableSavedViews={false}
      onRowClick={onSelectOutlet ? (row) => onSelectOutlet(row.outlet_id) : undefined}
    />
  );
}

export function PnlExpenseCategoriesPanel({ analytics }: { analytics: PnlAnalyticsDto }) {
  const data = analytics.expense_by_category.map((c) => ({
    name: c.category_name,
    code: c.category_code,
    amount: Number(c.amount),
    rawAmount: c.amount,
    txCount: c.tx_count,
  }));
  const { date_from, date_to } = analytics.current;

  return (
    <SurfaceCard className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Rincian Beban Operasional &amp; Gaji per Kategori</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Berasal dari Buku Kas BISNIS (`OPERATIONAL_EXPENSE` &amp; `PAYROLL_EXPENSE`), bersih dari reversal.
          </p>
        </div>
        <Link
          href={`/finance/ledger?date_from=${date_from}&date_to=${date_to}`}
          className="text-xs font-semibold text-[var(--primary)] hover:underline"
        >
          Buka Buku Kas →
        </Link>
      </div>

      {data.length === 0 ? (
        <p className="py-12 text-center text-xs text-[var(--text-muted)]">
          Belum ada pengeluaran operasional atau gaji pada rentang tanggal ini.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-64 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" accessibilityLayer={false} margin={{ left: 16, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
                    if (!active || !row) return null;
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg">
                        <p className="font-bold text-[var(--text)]">{row.name}</p>
                        <p className="font-mono tabular-nums text-[var(--danger-fg)]">{formatIdr(row.rawAmount)}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">{row.txCount} transaksi</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="amount" fill="var(--primary)" radius={[0, 4, 4, 0]} activeBar={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {data.map((row) => (
              <div key={row.code} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[var(--text)]">{row.name}</p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">{row.code} · {row.txCount} transaksi</p>
                </div>
                <span className="font-mono font-bold tabular-nums text-[var(--danger-fg)]">
                  {formatIdr(row.rawAmount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </SurfaceCard>
  );
}
