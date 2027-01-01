"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ActionButton,
  CraftDateInput,
  EmptyState,
  ErrorState,
  formatIdr,
  InfoTooltip,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  getInventoryReconciliation,
  getTrialBalance,
  type TrialBalanceRowDto,
} from "@/lib/finance-gl-api";
import { aggregateTrialBalanceByType, glAccountTypeLabel } from "@/lib/gl-utils";

type TbRow = TrialBalanceRowDto & Record<string, unknown>;

function fmtAxisShort(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}rb`;
  return String(v);
}

export function GlTrialBalancePanel({
  auth,
  outletId,
  enabled,
  onSelectAccount,
}: {
  auth: TenantAuthOptions;
  outletId: string | null;
  enabled: boolean;
  onSelectAccount: (acc: TrialBalanceRowDto) => void;
}) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const tbQ = useQuery({
    queryKey: ["fin-gl", "tb", auth.tenantId, outletId ?? "all", dateFrom, dateTo],
    queryFn: () =>
      getTrialBalance(auth, {
        outlet_id: outletId,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId && enabled),
  });

  const reconQ = useQuery({
    queryKey: ["fin-gl", "inv-recon", auth.tenantId, outletId ?? "all"],
    queryFn: () => getInventoryReconciliation(auth, outletId),
    enabled: Boolean(auth.token && auth.tenantId && enabled),
  });

  const payload = tbQ.data?.data;
  const rows = payload?.rows ?? [];
  const summary = payload?.summary;
  const chartData = aggregateTrialBalanceByType(rows);
  const hasMutatedChart = chartData.some((d) => d.debit > 0 || d.credit > 0);
  const varianceNum = Number(reconQ.data?.data?.variance ?? 0);

  const tbCols: CraftTableProps<TbRow>["columns"] = [
    {
      key: "code",
      label_id: "Kode",
      label_en: "Code",
      render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
    },
    { key: "name", label_id: "Nama Akun", label_en: "Name" },
    {
      key: "account_type",
      label_id: "Tipe",
      label_en: "Type",
      render: (v) => <StatusBadge label={glAccountTypeLabel(String(v))} tone="neutral" />,
    },
    {
      key: "total_debit",
      label_id: "Total Debit",
      label_en: "Dr",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span>,
    },
    {
      key: "total_credit",
      label_id: "Total Kredit",
      label_en: "Cr",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span>,
    },
    {
      key: "ending_balance",
      label_id: "Saldo Akhir",
      label_en: "Balance",
      align: "right",
      render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <SurfaceCard className="flex flex-wrap items-end gap-3 p-3.5">
        <div className="w-44 space-y-1 text-xs">
          <label htmlFor="tb-from" className="block font-semibold text-[var(--text-muted)]">
            Dari Tanggal
          </label>
          <CraftDateInput id="tb-from" value={dateFrom} onChange={setDateFrom} />
        </div>
        <div className="w-44 space-y-1 text-xs">
          <label htmlFor="tb-to" className="block font-semibold text-[var(--text-muted)]">
            s.d. Tanggal
          </label>
          <CraftDateInput id="tb-to" value={dateTo} onChange={setDateTo} />
        </div>
        {(dateFrom || dateTo) ? (
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => {
              setDateFrom("");
              setDateTo("");
            }}
          >
            Reset Periode
          </ActionButton>
        ) : null}
        {summary ? (
          <div className="ml-auto flex items-center gap-2 text-xs">
            <StatusBadge
              label={summary.is_balanced ? "Seimbang (Dr = Cr)" : "Tidak Seimbang"}
              tone={summary.is_balanced ? "success" : "danger"}
              dot
            />
          </div>
        ) : null}
      </SurfaceCard>

      {reconQ.isError ? (
        <ErrorState message={`Rekonsiliasi persediaan gagal dimuat: ${reconQ.error.message}`} onRetry={() => void reconQ.refetch()} />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Debit (Neraca Saldo)"
          value={formatIdr(summary?.total_debit ?? "0")}
          tone="neutral"
        />
        <StatCard
          label="Total Kredit (Neraca Saldo)"
          value={formatIdr(summary?.total_credit ?? "0")}
          tone={summary?.is_balanced === false ? "danger" : "info"}
        />
        <StatCard
          label="Nilai Persediaan FEFO"
          value={formatIdr(reconQ.data?.data?.inventory_lots_value ?? "0")}
          tone="neutral"
        />
        <StatCard
          label="Selisih Persediaan ↔ GL 1300"
          value={formatIdr(reconQ.data?.data?.variance ?? "0")}
          tone={Math.abs(varianceNum) < 0.01 ? "success" : "warning"}
        />
      </div>

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Distribusi Debit &amp; Kredit per Tipe Akun
              <InfoTooltip
                title="Komposisi Neraca Saldo"
                content="Mengelompokkan total mutasi Debit dan Kredit jurnal berstatus POSTED/REVERSED pada rentang filter aktif ke 5 kategori akun (Aset, Liabilitas, Ekuitas, Pendapatan, Beban)."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Dihitung server-side hanya dari jurnal yang telah diposting (bukan draf).
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" /> Debit
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--info)]" /> Kredit
            </span>
          </div>
        </div>

        {!hasMutatedChart ? (
          <EmptyState
            title="Belum ada mutasi jurnal pada periode ini"
            description="Setelah cutover diaktifkan dan jurnal diposting, grafik perbandingan Debit/Kredit akan tampil otomatis."
          />
        ) : (
          <div className="h-60 w-full [&_svg]:outline-none [&_.recharts-wrapper]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} accessibilityLayer={false}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtAxisShort} tick={{ fill: "var(--text-muted)", fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  cursor={{ fill: "var(--primary)", fillOpacity: 0.08, stroke: "none", strokeWidth: 0 }}
                  content={({ active, payload: items }) => {
                    if (!active || !items?.length) return null;
                    const row = items[0]?.payload as (typeof chartData)[number];
                    return (
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs shadow-xl">
                        <p className="mb-1 font-bold text-[var(--text)]">{row.label}</p>
                        <p className="font-mono tabular-nums text-[var(--text)]">Debit: {formatIdr(String(row.debit))}</p>
                        <p className="font-mono tabular-nums text-[var(--info-fg)]">Kredit: {formatIdr(String(row.credit))}</p>
                        <p className="mt-1 border-t border-[var(--border)] pt-1 font-mono font-bold tabular-nums text-[var(--text)]">
                          Saldo Akhir: {formatIdr(String(row.ending))}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="debit" name="Debit" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={38} />
                <Bar dataKey="credit" name="Kredit" fill="var(--info)" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>

      {tbQ.isError ? (
        <ErrorState message={tbQ.error.message} onRetry={() => void tbQ.refetch()} />
      ) : null}

      <CraftTable<TbRow>
        tableId="fin-gl-tb"
        tier="enterprise"
        language="id"
        data={rows as TbRow[]}
        columns={tbCols}
        isLoading={tbQ.isLoading}
        emptyMessage="Belum ada akun CoA. Buka tab CoA & Mapping (18) untuk provisioning."
        enableExport
        exportFilename="craftelist-trial-balance"
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        onRowClick={(r) => onSelectAccount(r)}
        onRefresh={() => void tbQ.refetch()}
        actions={(r) => <RowActions onView={() => onSelectAccount(r)} viewLabel={`Buku besar ${r.code}`} />}
      />
    </div>
  );
}
