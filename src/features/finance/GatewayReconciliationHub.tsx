"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftDateInput,
  CraftSlidingTabs,
  DetailDrawer,
  ErrorState,
  formatIdr,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import {
  listGatewaySettlements,
  listReceivables,
  payReceivable,
  updateReceivable,
  type CustomerReceivableDto,
  type GatewaySettlementDto,
} from "@/lib/finance-gl-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  GatewaySettlementDetailDrawer,
  ReceivableDetailDrawer,
} from "./FinanceDetailDrawers";
import { FinancePageShell } from "./FinanceSubNav";

type SetRow = GatewaySettlementDto & Record<string, unknown>;
type ArRow = CustomerReceivableDto & Record<string, unknown>;

export function GatewayReconciliationHub() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const [tab, setTab] = useState<"settlements" | "ar">("settlements");
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);
  const [detailSet, setDetailSet] = useState<GatewaySettlementDto | null>(null);
  const [detailAr, setDetailAr] = useState<CustomerReceivableDto | null>(null);
  const [editAr, setEditAr] = useState<CustomerReceivableDto | null>(null);
  const [editDueDate, setEditDueDate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [payArTarget, setPayArTarget] = useState<CustomerReceivableDto | null>(null);
  const [payAmount, setPayAmount] = useState("");

  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const allowed = activeRole === "OWNER" || activeRole === "FINANCE_ADMIN";

  const setQ = useQuery({
    queryKey: ["fin-recon", "settlements", activeTenantId],
    queryFn: () => listGatewaySettlements(auth),
    enabled: Boolean(accessToken && activeTenantId && allowed && tab === "settlements"),
  });
  const arQ = useQuery({
    queryKey: ["fin-recon", "receivables", activeTenantId],
    queryFn: () => listReceivables(auth),
    enabled: Boolean(accessToken && activeTenantId && allowed && tab === "ar"),
  });

  const payAr = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: string }) => payReceivable(auth, id, amount),
    onSuccess: () => {
      setPayArTarget(null);
      setPayAmount("");
      setFeedback({ kind: "success", text: "Pembayaran piutang B2B dicatat." });
      void qc.invalidateQueries({ queryKey: ["fin-recon", "receivables"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mencatat pembayaran." }),
  });

  const patchAr = useMutation({
    mutationFn: () =>
      updateReceivable(auth, editAr!.id, {
        due_date: editDueDate || undefined,
        notes: editNotes.trim() || undefined,
        clear_notes: !editNotes.trim(),
      }),
    onSuccess: () => {
      setEditAr(null);
      setFeedback({ kind: "success", text: "Jatuh tempo & catatan piutang B2B diperbarui." });
      void qc.invalidateQueries({ queryKey: ["fin-recon", "receivables"] });
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui piutang." }),
  });

  const setRows = (setQ.data?.data ?? []) as SetRow[];
  const arRows = (arQ.data?.data ?? []) as ArRow[];

  const setCols: CraftTableProps<SetRow>["columns"] = [
    { key: "payout_date", label_id: "Tgl Cair", label_en: "Date", sortable: true },
    { key: "provider", label_id: "Provider", label_en: "Provider", render: (v) => <StatusBadge label={String(v)} tone="info" /> },
    { key: "bank_reference", label_id: "Referensi Bank", label_en: "Ref", render: (v) => <span className="font-mono text-xs">{String(v)}</span> },
    { key: "gross_amount", label_id: "Bruto (Net Refund)", label_en: "Gross", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "total_mdr_fee", label_id: "Fee MDR + PPN", label_en: "Fee", align: "right", render: (_v, r) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(Number(r.total_mdr_fee) + Number(r.total_ppn_fee)))}</span> },
    { key: "variance_amount", label_id: "Selisih Bank", label_en: "Variance", align: "right", render: (v) => <StatusBadge label={formatIdr(String(v))} tone={Number(v) === 0 ? "success" : "warning"} /> },
    { key: "net_received", label_id: "Diterima Bersih", label_en: "Net", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span> },
  ];

  const arCols: CraftTableProps<ArRow>["columns"] = [
    { key: "invoice_no", label_id: "Invoice", label_en: "Invoice", render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span> },
    { key: "customer_name", label_id: "Klien B2B", label_en: "Customer" },
    { key: "due_date", label_id: "Jatuh Tempo", label_en: "Due" },
    { key: "total_amount", label_id: "Total", label_en: "Total", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "paid_amount", label_id: "Terbayar", label_en: "Paid", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v))}</span> },
    { key: "status", label_id: "Status", label_en: "Status", render: (v) => <StatusBadge label={String(v)} tone={v === "PAID" ? "success" : v === "OVERDUE" ? "danger" : "warning"} dot /> },
  ];

  return (
    <FinancePageShell
      title="Rekonsiliasi Gateway & Piutang B2B"
      subtitle="Clearing T+0 vs pencairan bank T+1/T+2 (mendukung refund/chargeback & selisih pembulatan) serta invoice B2B."
      requiredTier="FULL"
    >
      {!allowed ? (
        <SurfaceCard className="text-sm text-[var(--text-muted)]">
          Halaman ini hanya dapat diakses oleh <strong>Pemilik Usaha</strong> atau <strong>Admin Keuangan</strong>.
        </SurfaceCard>
      ) : (
        <div className="space-y-4">
          <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          <CraftSlidingTabs
            tabs={[
              { id: "settlements" as const, label: "Settlement Gateway" },
              { id: "ar" as const, label: "Piutang B2B (AR)" },
            ]}
            activeId={tab}
            ariaLabel="Tab Rekonsiliasi dan Piutang B2B"
            onChange={setTab}
          />

          {tab === "settlements" ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard label="Total Batch Settlement" value={setRows.length} tone="neutral" loading={setQ.isLoading} />
                <StatCard label="Batch dengan Selisih" value={setRows.filter((r) => Number(r.variance_amount) !== 0).length} tone="warning" loading={setQ.isLoading} />
              </div>
              {setQ.isError ? <ErrorState message={setQ.error.message} onRetry={() => void setQ.refetch()} /> : null}
              <CraftTable<SetRow>
                tableId="fin-recon-settlements"
                tier="enterprise"
                language="id"
                data={setRows}
                columns={setCols}
                isLoading={setQ.isLoading}
                emptyMessage="Belum ada batch settlement gateway."
                enableExport
                exportFilename="craftelist-gateway-settlements"
                enableRowDuplicate={false}
                enableAuditDrawer={false}
                onRowClick={(row) => setDetailSet(row)}
                onRefresh={() => void setQ.refetch()}
                actions={(row) => (
                  <RowActions
                    onView={() => setDetailSet(row)}
                    viewLabel={`Lihat rincian ${row.bank_reference}`}
                  />
                )}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {arQ.isError ? <ErrorState message={arQ.error.message} onRetry={() => void arQ.refetch()} /> : null}
              <CraftTable<ArRow>
                tableId="fin-recon-ar"
                tier="enterprise"
                language="id"
                data={arRows}
                columns={arCols}
                isLoading={arQ.isLoading}
                emptyMessage="Belum ada tagihan piutang B2B."
                enableRowDuplicate={false}
                enableAuditDrawer={false}
                onRowClick={(row) => setDetailAr(row)}
                onRefresh={() => void arQ.refetch()}
                actions={(r) => {
                  const rem = Math.max(0, Number(r.total_amount) - Number(r.paid_amount));
                  const locked = r.status === "PAID" || r.status === "WRITTEN_OFF";
                  return (
                    <RowActions
                      onView={() => setDetailAr(r)}
                      viewLabel={`Detail ${r.invoice_no}`}
                      onEdit={() => {
                        setEditAr(r);
                        setEditDueDate(r.due_date);
                        setEditNotes(r.notes ?? "");
                      }}
                      editLabel={`Edit ${r.invoice_no}`}
                      editDisabled={locked}
                      editDisabledReason="Piutang sudah lunas / dihapusbukukan"
                      primaryAction={
                        !locked && rem > 0 ? (
                          <ActionButton
                            variant="secondary"
                            onClick={() => {
                              setPayArTarget(r);
                              setPayAmount(String(rem));
                            }}
                            className="h-8 rounded-lg px-2.5 text-[11px]"
                          >
                            Bayar
                          </ActionButton>
                        ) : null
                      }
                    />
                  );
                }}
              />
            </div>
          )}

          <GatewaySettlementDetailDrawer auth={auth} settlement={detailSet} onClose={() => setDetailSet(null)} />
          <ReceivableDetailDrawer receivable={detailAr} onClose={() => setDetailAr(null)} />

          <DetailDrawer
            open={Boolean(editAr)}
            onClose={() => setEditAr(null)}
            maxWidthClass="max-w-md"
            title={editAr ? `Edit Piutang ${editAr.invoice_no}` : "Edit Piutang"}
            subtitle={editAr?.customer_name}
          >
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); patchAr.mutate(); }} className="space-y-3">
              <div className="space-y-1 text-xs font-semibold">
                <label htmlFor="ar-due" className="block">Jatuh Tempo</label>
                <CraftDateInput id="ar-due" value={editDueDate} onChange={setEditDueDate} allowClear={false} required />
              </div>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Catatan</span>
                <textarea rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-normal" />
              </label>
              <div className="flex justify-end gap-2">
                <ActionButton type="button" variant="secondary" onClick={() => setEditAr(null)}>Batal</ActionButton>
                <ActionButton type="submit" disabled={patchAr.isPending}>{patchAr.isPending ? "Menyimpan..." : "Simpan"}</ActionButton>
              </div>
            </form>
          </DetailDrawer>

          <DetailDrawer
            open={Boolean(payArTarget)}
            onClose={() => setPayArTarget(null)}
            maxWidthClass="max-w-md"
            title={payArTarget ? `Catat Pembayaran ${payArTarget.invoice_no}` : "Catat Pembayaran"}
            subtitle={payArTarget ? `Sisa piutang: ${formatIdr(String(Math.max(0, Number(payArTarget.total_amount) - Number(payArTarget.paid_amount))))}` : undefined}
          >
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                if (payArTarget && Number(payAmount) > 0) payAr.mutate({ id: payArTarget.id, amount: payAmount.trim() });
              }}
              className="space-y-3"
            >
              <label className="block space-y-1 text-xs font-semibold">
                <span>Nominal Pembayaran (Rp, boleh cicilan parsial)</span>
                <input required type="number" min="1" step="0.0001" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
              </label>
              <div className="flex justify-end gap-2">
                <ActionButton type="button" variant="secondary" onClick={() => setPayArTarget(null)}>Batal</ActionButton>
                <ActionButton type="submit" disabled={payAr.isPending}>{payAr.isPending ? "Menyimpan..." : "Simpan Pembayaran"}</ActionButton>
              </div>
            </form>
          </DetailDrawer>
        </div>
      )}
    </FinancePageShell>
  );
}
