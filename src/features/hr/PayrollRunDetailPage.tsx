"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ErrorState,
  formatIdr,
  RowActions,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import {
  approvePayrollRun,
  createAdjustmentRun,
  downloadPayslipBlob,
  getPayrollRun,
  payPayrollRun,
  type PayrollItemDto,
} from "@/lib/hr-full-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { PayrollItemDetailDrawer } from "./HrDetailDrawers";
import { HrPageShell } from "./HrSubNav";

type ItemRow = PayrollItemDto & Record<string, unknown>;

export function PayrollRunDetailPage({ runId }: { runId: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);
  const [confirmPay, setConfirmPay] = useState(false);
  const [detailItem, setDetailItem] = useState<PayrollItemDto | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const q = useQuery({
    queryKey: ["hr", "payroll-run", runId],
    queryFn: () => getPayrollRun(auth, runId),
    enabled: Boolean(accessToken && activeTenantId && runId),
  });

  const approveMut = useMutation({
    mutationFn: () => approvePayrollRun(auth, runId),
    onSuccess: (res) => {
      setFeedback({ kind: "success", text: `Payroll disetujui. Mode posting dibekukan ke ${res.data.posting_mode_snapshot}.` });
      void qc.invalidateQueries({ queryKey: ["hr", "payroll-run", runId] });
      void qc.invalidateQueries({ queryKey: ["hr", "payroll-runs"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyetujui payroll." }),
  });

  const payMut = useMutation({
    mutationFn: () => payPayrollRun(auth, runId),
    onSuccess: () => {
      setConfirmPay(false);
      setFeedback({ kind: "success", text: "Payroll ditandai PAID (append-only) & cicilan kasbon telah dipotong." });
      void qc.invalidateQueries({ queryKey: ["hr", "payroll-run", runId] });
      void qc.invalidateQueries({ queryKey: ["hr", "payroll-runs"] });
      void qc.invalidateQueries({ queryKey: ["hr", "cash-advances"] });
    },
    onError: (e) => {
      setConfirmPay(false);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membayar payroll." });
    },
  });

  const adjMut = useMutation({
    mutationFn: () =>
      createAdjustmentRun(auth, runId, {
        notes: `Koreksi payroll run ${runId.slice(0, 8)}`,
        idempotency_key: `adj-${runId.slice(0, 8)}-${Date.now()}`,
      }),
    onSuccess: (res) => router.push(`/hr/payroll/${res.data.id}`),
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuat run penyesuaian." }),
  });

  async function handleSlip(item: PayrollItemDto) {
    try {
      const blob = await downloadPayslipBlob(auth, item.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `payslip-${item.employee_code.toLowerCase()}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mengunduh slip gaji." });
    }
  }

  const run = q.data?.data.run;
  const items = (q.data?.data.items ?? []) as ItemRow[];

  const cols: CraftTableProps<ItemRow>["columns"] = [
    { key: "employee_name", label_id: "Karyawan", label_en: "Employee", render: (_v, r) => (<div><p className="text-xs font-bold">{r.employee_name}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.employee_code}</p></div>) },
    { key: "gross_pay", label_id: "Bruto", label_en: "Gross", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "bpjs_employee", label_id: "BPJS Kary.", label_en: "BPJS Emp", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "pph21_ter", label_id: "PPh 21", label_en: "Tax", align: "right", render: (_v, r) => (<div className="text-right"><p className="font-mono text-xs tabular-nums">{formatIdr(r.pph21_ter)}</p><p className="text-[10px] text-[var(--text-muted)]">{r.tax_method}</p></div>) },
    { key: "cash_advance_deduction", label_id: "Kasbon", label_en: "Advance", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "net_pay", label_id: "Take Home Pay", label_en: "Net", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span> },
  ];

  return (
    <HrPageShell
      title={run ? `Payroll ${run.period_year}-${String(run.period_month).padStart(2, "0")} (${run.run_kind})` : "Detail Payroll"}
      subtitle="Slip gaji PDF bersifat rahasia, dan payroll PAID bersifat append-only (koreksi via adjustment run)."
      requiredTier="FULL"
      action={
        <Link href="/hr/payroll" className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold">
          ← Daftar Payroll
        </Link>
      }
    >
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {q.isError ? <ErrorState message={q.error.message} onRetry={() => void q.refetch()} /> : null}
      {q.isLoading || !run ? (
        <SkeletonBlock className="h-48 w-full" />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Bruto" value={formatIdr(run.total_gross)} tone="neutral" />
            <StatCard label="Total Potongan" value={formatIdr(run.total_deductions)} tone="warning" />
            <StatCard label="BPJS Perusahaan" value={formatIdr(run.total_company_contributions)} tone="info" />
            <StatCard label="Take Home Pay" value={formatIdr(run.total_net_pay)} tone="success" />
          </div>

          <SurfaceCard className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge label={run.status} tone={run.status === "PAID" ? "success" : run.status === "APPROVED" ? "warning" : "neutral"} dot />
              <StatusBadge label={`Posting: ${run.posting_mode_snapshot}`} tone="info" />
            </div>
            <div className="flex flex-wrap gap-2">
              {run.status === "DRAFT" ? (
                <ActionButton disabled={approveMut.isPending} onClick={() => approveMut.mutate()}>
                  Setujui &amp; Bekukan Mode Posting
                </ActionButton>
              ) : null}
              {run.status === "APPROVED" ? (
                <ActionButton disabled={payMut.isPending} onClick={() => setConfirmPay(true)}>
                  Bayar Payroll (Append-Only)
                </ActionButton>
              ) : null}
              {run.status === "PAID" ? (
                <ActionButton variant="secondary" disabled={adjMut.isPending} onClick={() => adjMut.mutate()}>
                  Buat Adjustment Run
                </ActionButton>
              ) : null}
            </div>
          </SurfaceCard>

          <CraftTable<ItemRow>
            tableId="hr-payroll-items"
            tier="enterprise"
            language="id"
            data={items}
            columns={cols}
            emptyMessage="Tidak ada karyawan dalam payroll run ini."
            enableExport
            exportFilename={`payroll-${run.period_year}-${run.period_month}`}
            enableRowDuplicate={false}
            enableAuditDrawer={false}
            onRowClick={(row) => setDetailItem(row)}
            onRefresh={() => void q.refetch()}
            actions={(row) => (
              <RowActions
                onView={() => setDetailItem(row)}
                viewLabel={`Pratinjau slip ${row.employee_name}`}
                primaryAction={
                  <ActionButton variant="secondary" onClick={() => void handleSlip(row)} className="h-8 rounded-lg px-2.5 text-[11px]">
                    Slip PDF
                  </ActionButton>
                }
              />
            )}
          />
          <PayrollItemDetailDrawer
            item={detailItem}
            onClose={() => setDetailItem(null)}
            onDownloadPdf={(it) => void handleSlip(it)}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmPay}
        title="Bayar Payroll (Append-Only)?"
        description="Setelah PAID, nominal tidak dapat diubah kembali (koreksi lewat Adjustment Run). Cicilan kasbon karyawan akan dipotong otomatis."
        confirmLabel="Ya, Bayar Sekarang"
        loading={payMut.isPending}
        onCancel={() => setConfirmPay(false)}
        onConfirm={() => payMut.mutate()}
      />
    </HrPageShell>
  );
}
