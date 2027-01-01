"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  ExternalLink,
  formatIdr,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { EntitlementLockedCard } from "@/components/EntitlementLockedCard";
import type { SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import type { TenantAuthOptions } from "@/lib/api-client";
import { previewCapexDepreciation } from "@/lib/capex-api";
import { depreciationStatusMeta, MONTH_OPTIONS } from "@/lib/capex-utils";
import {
  listDepreciations,
  runMonthlyDepreciation,
  type AssetDepreciationRunDto,
} from "@/lib/finance-gl-api";

type PreviewRow = {
  id: string;
  asset_code: string;
  asset_name: string;
  status: string;
  amount: string;
  net_book_value_after: string;
  reason: string;
} & Record<string, unknown>;

type RunRow = AssetDepreciationRunDto & Record<string, unknown>;

export function CapexDepreciationPanel({
  auth,
  hasFullDepreciation,
  canRunDepreciation,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  hasFullDepreciation: boolean;
  canRunDepreciation: boolean;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const qc = useQueryClient();
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));

  const previewQ = useQuery({
    queryKey: ["finance", "capex-dep-preview", auth.tenantId, year, month],
    queryFn: () => previewCapexDepreciation(auth, Number(year), Number(month)),
    enabled: Boolean(auth.token && auth.tenantId && hasFullDepreciation),
  });

  const historyQ = useQuery({
    queryKey: ["fin-gl", "dep", auth.tenantId],
    queryFn: () => listDepreciations(auth),
    enabled: Boolean(auth.token && auth.tenantId && hasFullDepreciation && canRunDepreciation),
  });

  const runMut = useMutation({
    mutationFn: () => runMonthlyDepreciation(auth, { period_year: Number(year), period_month: Number(month) }),
    onSuccess: (res) => {
      onFeedback({
        kind: "success",
        text: `Penyusutan ${year}-${month.padStart(2, "0")} selesai: ${res.data.processed_assets} aset diposting.`,
      });
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-summary"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-dep-preview"] });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memproses penyusutan." }),
  });

  if (!hasFullDepreciation) {
    return (
      <EntitlementLockedCard
        moduleName="Penyusutan Otomatis & Jurnal GL (allow_capex_depreciation)"
        requiredTier="FULL"
        activeTier="LITE"
      />
    );
  }

  const p = previewQ.data?.data;
  const yearOptions = Array.from({ length: 7 }, (_, i) => {
    const y = now.getFullYear() - 4 + i;
    return { value: String(y), label: String(y) };
  });

  const previewCols: CraftTableProps<PreviewRow>["columns"] = [
    { key: "asset_code", label_id: "Kode", label_en: "Code" },
    { key: "asset_name", label_id: "Aset", label_en: "Asset" },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      render: (v) => {
        const m = depreciationStatusMeta(String(v ?? ""));
        return <StatusBadge label={m.label} tone={m.tone} />;
      },
    },
    {
      key: "amount",
      label_id: "Susut Periode",
      label_en: "Amount",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v ?? "0"))}</span>,
    },
    {
      key: "net_book_value_after",
      label_id: "Nilai Buku Akhir",
      label_en: "NBV After",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v ?? "0"))}</span>,
    },
    { key: "reason", label_id: "Keterangan", label_en: "Note" },
  ];

  const runCols: CraftTableProps<RunRow>["columns"] = [
    { key: "asset_name", label_id: "Aset CapEx", label_en: "Asset" },
    {
      key: "period_month",
      label_id: "Periode",
      label_en: "Period",
      render: (_v, r) => <span className="font-mono text-xs">{r.period_year}-{String(r.period_month).padStart(2, "0")}</span>,
    },
    {
      key: "amount",
      label_id: "Nominal",
      label_en: "Amount",
      align: "right",
      render: (v) => <span className="font-mono text-xs font-semibold tabular-nums">{formatIdr(String(v ?? "0"))}</span>,
    },
    {
      key: "journal_entry_id",
      label_id: "Jurnal GL",
      label_en: "GL Journal",
      render: (v) => <StatusBadge label={v ? "Posted" : "No Cutover"} tone={v ? "success" : "warning"} />,
    },
  ];

  const readyRows: PreviewRow[] = (p?.ready_items ?? []).map((x) => ({
    id: x.capex_asset_id,
    asset_code: x.asset_code ?? "—",
    asset_name: x.asset_name,
    status: x.status,
    amount: x.amount,
    net_book_value_after: x.net_book_value_after,
    reason: x.is_final_adjustment ? "Penyesuaian bulan terakhir (exact)" : "Siap diposting",
  }));
  const skipRows: PreviewRow[] = (p?.skipped_items ?? []).map((x) => ({
    id: x.capex_asset_id,
    asset_code: x.asset_code ?? "—",
    asset_name: x.asset_name,
    status: x.status,
    amount: x.amount,
    net_book_value_after: x.net_book_value_after,
    reason: x.reason ?? "Dilewati",
  }));

  return (
    <div className="space-y-4">
      <SurfaceCard className="flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-28"><CraftSelect id="dep-year" label="Tahun" value={year} onChange={setYear} options={yearOptions} /></div>
          <div className="w-36"><CraftSelect id="dep-month" label="Bulan" value={month} onChange={setMonth} options={MONTH_OPTIONS.map((m) => ({ value: m.value, label: m.label }))} /></div>
          <Link href="/finance/gl?tab=assets" className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
            Buka Akuntansi GL <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
        {canRunDepreciation ? (
          <ActionButton
            disabled={runMut.isPending || !p || p.ready_count === 0 || p.period_closed}
            onClick={() => runMut.mutate()}
          >
            {runMut.isPending ? "Memproses..." : `Jalankan Penyusutan (${p?.ready_count ?? 0} aset)`}
          </ActionButton>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">Posting penyusutan khusus OWNER / FINANCE_ADMIN.</span>
        )}
      </SurfaceCard>

      {previewQ.isLoading ? (
        <SkeletonBlock className="h-40 w-full" />
      ) : previewQ.isError ? (
        <ErrorState message={previewQ.error.message} onRetry={() => void previewQ.refetch()} />
      ) : p ? (
        <>
          {!p.gl_cutover_active ? (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-3 text-xs text-[var(--text)]">
              <strong>Info Cutover GL:</strong> Status cutover GL masih <code>PENDING_CUTOVER</code>. Penyusutan akan tetap dicatat append-only di <code>asset_depreciation_runs</code>, tetapi jurnal otomatis <code>Dr 6300 / Cr 1510</code> baru terbentuk setelah Cutover GL diaktifkan.
            </div>
          ) : null}
          {p.period_closed ? (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger-fg)]">
              Periode {year}-{month.padStart(2, "0")} sudah ditutup (CLOSED) dan tidak dapat diposting ulang.
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Siap Susut" value={`${p.ready_count} aset`} tone="info" />
            <StatCard label="Total Beban Periode" value={formatIdr(p.total_amount)} tone="warning" />
            <StatCard label="Sudah Diposting" value={`${p.already_posted_count} aset`} tone="success" />
            <StatCard label="Dilewati" value={`${p.skipped_count} aset`} tone="neutral" />
          </div>

          <SurfaceCard className="space-y-3 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">Aset Siap Disusutkan ({readyRows.length})</h3>
            <CraftTable<PreviewRow> tableId="capex-dep-ready" tier="enterprise" language="id" data={readyRows} columns={previewCols} enableRowDuplicate={false} enableAuditDrawer={false} emptyMessage="Tidak ada aset yang siap disusutkan pada periode ini." />
          </SurfaceCard>

          <SurfaceCard className="space-y-3 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">Aset Dilewati &amp; Alasannya ({skipRows.length})</h3>
            <CraftTable<PreviewRow> tableId="capex-dep-skip" tier="enterprise" language="id" data={skipRows} columns={previewCols} enableRowDuplicate={false} enableAuditDrawer={false} emptyMessage="Semua aset masuk daftar siap susut." />
          </SurfaceCard>
        </>
      ) : null}

      {canRunDepreciation ? (
        <SurfaceCard className="space-y-3 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">Riwayat Penyusutan Append-Only</h3>
          {historyQ.isError ? (
            <ErrorState message={historyQ.error.message} onRetry={() => void historyQ.refetch()} />
          ) : (
            <CraftTable<RunRow> tableId="capex-dep-history" tier="enterprise" language="id" data={(historyQ.data?.data ?? []) as RunRow[]} columns={runCols} isLoading={historyQ.isLoading} enableRowDuplicate={false} enableAuditDrawer={false} emptyMessage="Belum ada histori penyusutan yang diposting." onRefresh={() => void historyQ.refetch()} />
          )}
        </SurfaceCard>
      ) : null}
    </div>
  );
}
