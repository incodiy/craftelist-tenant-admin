"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  ExternalLink,
  FeedbackBanner,
  formatIdr,
  ItemThumbnail,
  RotateCcw,
  RowActions,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { tenantRequest } from "@/lib/api-client";
import { fetchInventoryRefs, listSupplierPayables, type BasicRefItem, type SupplierPayableDto } from "@/lib/f6a-api";
import {
  getSupplierPaymentProofUrl,
  listSupplierPaymentsV2,
  reverseSupplierPayment,
  type SupplierPaymentV2,
} from "@/lib/payables-ar-api";
import { getAgingBucketLabel } from "@/lib/payables-ar-utils";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  formatHumanDateTime,
  getDueCountdown,
  PAY_STATUS_META,
  type FeedbackState,
} from "@/features/inventory/inventory-labels";
import { PayablePaymentDrawer } from "@/features/inventory/PayablePaymentDrawer";
import { PurchaseDetailDrawer } from "@/features/inventory/PurchaseDetailDrawer";
import { FinancePaginationBar } from "../FinancePaginationBar";

type PayableRow = SupplierPayableDto & Record<string, unknown>;

export function PayablesPanel({
  todayIso,
  canPay,
  canReverse,
  initialBucket,
  onClearBucket,
  onFeedback,
}: {
  todayIso: string;
  canPay: boolean;
  canReverse: boolean;
  initialBucket: string;
  onClearBucket: () => void;
  onFeedback: (fb: FeedbackState) => void;
}) {
  const qc = useQueryClient();
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [includeSettled, setIncludeSettled] = useState(false);
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");
  const [detailPoId, setDetailPoId] = useState<string | null>(null);
  const [historyPo, setHistoryPo] = useState<SupplierPayableDto | null>(null);
  const [selectedPo, setSelectedPo] = useState<SupplierPayableDto | null>(null);
  const [initialPayAmt, setInitialPayAmt] = useState<string | undefined>(undefined);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const refsQ = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId),
  });
  const suppliersQ = useQuery({
    queryKey: ["masters", "suppliers", activeTenantId],
    queryFn: () => tenantRequest<BasicRefItem[]>("/masters/suppliers?per_page=100"),
    enabled: Boolean(activeTenantId),
  });

  const q = useQuery({
    queryKey: [
      "payables-ar", "ap-list", activeTenantId, activeOutletId ?? "all",
      page, perPage, search, supplierId, overdueOnly, includeSettled, initialBucket, dueFrom, dueTo,
    ],
    queryFn: () =>
      listSupplierPayables({
        page, per_page: perPage, outlet_id: outletIdParam,
        supplier_id: supplierId || undefined,
        search: search || undefined,
        overdue_only: overdueOnly || undefined,
        include_settled: includeSettled,
        ...(initialBucket ? { aging_bucket: initialBucket } : {}),
        ...(dueFrom ? { due_from: dueFrom } : {}),
        ...(dueTo ? { due_to: dueTo } : {}),
      } as Parameters<typeof listSupplierPayables>[0]),
    enabled: Boolean(activeTenantId),
  });

  const rows = (q.data?.data ?? []) as PayableRow[];
  const total = q.data?.meta?.total ?? rows.length;
  const suppliers = suppliersQ.data?.data ?? [];

  const columns: CraftTableProps<PayableRow>["columns"] = [
    {
      key: "po_number",
      label_id: "No. Pembelian & Item",
      label_en: "PO",
      sortable: true,
      render: (_v, row) => {
        const first = row.items_preview?.[0];
        const extra = Math.max(0, (row.item_count ?? 0) - 1);
        return (
          <div className="flex items-center gap-3">
            <ItemThumbnail src={first?.image_url} alt={first?.item_name ?? row.po_number} itemType={first?.item_type} size="md" />
            <div className="min-w-0">
              <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.po_number}</p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {first ? `${first.item_name}${extra > 0 ? ` +${extra} item` : ""}` : `${row.item_count} item`}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "supplier_name",
      label_id: "Supplier & Cabang",
      label_en: "Supplier",
      sortable: true,
      render: (_v, row) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[var(--text)]">{row.supplier_name}</p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">{row.outlet_name}</p>
        </div>
      ),
    },
    {
      key: "due_date",
      label_id: "Jatuh Tempo",
      label_en: "Due Date",
      sortable: true,
      render: (_v, row) => {
        const due = getDueCountdown(row.due_date, row.payment_status, todayIso);
        return (
          <div className="flex flex-col items-start gap-1 font-mono text-xs tabular-nums">
            <span>{row.due_date ?? "—"}</span>
            {due ? <StatusBadge label={due.label} tone={due.tone} /> : null}
          </div>
        );
      },
    },
    {
      key: "payment_status",
      label_id: "Status",
      label_en: "Status",
      render: (val) => {
        const m = PAY_STATUS_META[String(val)] ?? { label: String(val), tone: "neutral" as const };
        return <StatusBadge label={m.label} tone={m.tone} dot />;
      },
    },
    {
      key: "balance_due",
      label_id: "Sisa Hutang / Total",
      label_en: "Balance",
      align: "right",
      render: (_v, row) => (
        <div className="text-right font-mono tabular-nums">
          <p className="text-xs font-bold text-[var(--text)]">{formatIdr(row.balance_due)}</p>
          <p className="text-[11px] text-[var(--text-muted)]">dari {formatIdr(row.total_amount)}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {refsQ.isError ? <ErrorState message={`Gagal memuat metode bayar: ${refsQ.error.message}`} onRetry={() => void refsQ.refetch()} /> : null}
      {suppliersQ.isError ? <ErrorState message={`Gagal memuat daftar supplier: ${suppliersQ.error.message}`} onRetry={() => void suppliersQ.refetch()} /> : null}
      <SurfaceCard className="space-y-3 p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <input type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Cari No. PO, nama/kode supplier..." className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs lg:col-span-2" />
          <CraftSelect
            id="ap-supplier-filter"
            value={supplierId}
            onChange={(v) => { setSupplierId(v); setPage(1); }}
            options={[{ value: "", label: "Semua Supplier" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]}
          />
          <button
            type="button"
            onClick={() => {
              setSearchInput(""); setSearch(""); setSupplierId(""); setOverdueOnly(false);
              setIncludeSettled(false); setDueFrom(""); setDueTo(""); onClearBucket(); setPage(1);
            }}
            className="min-h-10 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
          >
            Reset Filter
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-nowrap items-center gap-2">
            <div className="w-40 shrink-0"><CraftDateInput id="ap-due-from" ariaLabel="Jatuh Tempo Dari" value={dueFrom} max={dueTo || undefined} onChange={(v) => { setDueFrom(v); setPage(1); }} /></div>
            <span className="shrink-0 text-xs text-[var(--text-muted)]">s.d.</span>
            <div className="w-40 shrink-0"><CraftDateInput id="ap-due-to" ariaLabel="Jatuh Tempo Sampai" value={dueTo} min={dueFrom || undefined} onChange={(v) => { setDueTo(v); setPage(1); }} /></div>
            {initialBucket ? (
              <button type="button" onClick={onClearBucket} className="cursor-pointer rounded-full border border-[var(--primary)] bg-[var(--primary)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
                Umur: {getAgingBucketLabel(initialBucket)} ×
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" checked={overdueOnly} onChange={(e) => { setOverdueOnly(e.target.checked); setPage(1); }} className="h-4 w-4 shrink-0 accent-[var(--primary)]" />
              Hanya lewat jatuh tempo
            </label>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" checked={includeSettled} onChange={(e) => { setIncludeSettled(e.target.checked); setPage(1); }} className="h-4 w-4 shrink-0 accent-[var(--primary)]" />
              Tampilkan Lunas
            </label>
          </div>
        </div>
      </SurfaceCard>

      {q.isError ? <ErrorState message={q.error.message} onRetry={() => void q.refetch()} /> : null}
      <CraftTable<PayableRow>
        tableId="finance-ap-payables-v2"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        isLoading={q.isLoading}
        emptyMessage="Tidak ada nota hutang supplier pada filter ini."
        enableExport
        exportFilename="craftelist-utang-supplier"
        enableColumnToggle
        enableFilterChips={false}
        enableSavedViews={false}
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        onRowClick={(row) => setHistoryPo(row)}
        onRefresh={() => { void q.refetch(); void qc.invalidateQueries({ queryKey: ["payables-ar"] }); }}
        actions={(row) => (
          <RowActions
            onView={() => setHistoryPo(row)}
            viewLabel="Riwayat cicilan & pembalikan"
            overflowItems={[{ id: "po-detail", label: "Detail PO & Item", onSelect: () => setDetailPoId(row.purchase_order_id) }]}
            primaryAction={
              canPay && row.payment_status !== "LUNAS" ? (
                <ActionButton type="button" onClick={() => { setSelectedPo(row); setInitialPayAmt(row.balance_due); }} className="h-8 rounded-lg px-2.5 text-[11px]">
                  Bayar
                </ActionButton>
              ) : null
            }
          />
        )}
      />
      <FinancePaginationBar
        idPrefix="ap"
        total={total}
        unitLabel="nota"
        page={page}
        perPage={perPage}
        onPageChange={setPage}
        onPerPageChange={setPerPage}
      />

      <PurchaseDetailDrawer
        auth={auth}
        purchaseId={detailPoId}
        todayIso={todayIso}
        onClose={() => setDetailPoId(null)}
        onPayNow={canPay ? (_id, bal) => { const hit = rows.find((r) => r.purchase_order_id === detailPoId); setDetailPoId(null); if (hit) { setSelectedPo(hit); setInitialPayAmt(bal); } } : undefined}
      />
      <PayablePaymentDrawer
        payable={selectedPo}
        paymentMethods={refsQ.data?.paymentMethods ?? []}
        initialAmount={initialPayAmt}
        todayIso={todayIso}
        onClose={() => setSelectedPo(null)}
        onSuccess={(msg) => onFeedback({ kind: "success", text: msg })}
      />
      <SupplierPaymentHistoryDrawer
        payable={historyPo}
        canReverse={canReverse}
        onClose={() => setHistoryPo(null)}
        onPayNow={canPay ? (po) => { setHistoryPo(null); setSelectedPo(po); setInitialPayAmt(po.balance_due); } : undefined}
        onSuccess={(msg) => onFeedback({ kind: "success", text: msg })}
      />
    </div>
  );
}

function SupplierPaymentHistoryDrawer({
  payable,
  canReverse,
  onClose,
  onPayNow,
  onSuccess,
}: {
  payable: SupplierPayableDto | null;
  canReverse: boolean;
  onClose: () => void;
  onPayNow?: (po: SupplierPayableDto) => void;
  onSuccess: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [revTarget, setRevTarget] = useState<SupplierPaymentV2 | null>(null);
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const q = useQuery({
    queryKey: ["payables-ar", "ap-history", payable?.purchase_order_id],
    queryFn: () => listSupplierPaymentsV2(payable!.purchase_order_id),
    enabled: Boolean(payable?.purchase_order_id),
  });

  const revMut = useMutation({
    mutationFn: () => reverseSupplierPayment(payable!.purchase_order_id, revTarget!.id, reason.trim()),
    onSuccess: () => {
      setConfirmOpen(false); setRevTarget(null); setReason("");
      void qc.invalidateQueries({ queryKey: ["payables-ar"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      onSuccess("Pembayaran supplier dibalik secara append-only.");
    },
    onError: (e) => { setConfirmOpen(false); setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membalik pembayaran." }); },
  });

  async function openProof(pid: string) {
    try {
      const res = await getSupplierPaymentProofUrl(payable!.purchase_order_id, pid);
      window.open(res.data.signed_url, "_blank", "noopener,noreferrer");
    } catch (e) { setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuka bukti." }); }
  }

  return (
    <>
      <DetailDrawer
        open={Boolean(payable)}
        onClose={onClose}
        maxWidthClass="max-w-2xl"
        title={payable ? `Cicilan & Audit ${payable.po_number}` : "Histori Pembayaran"}
        subtitle={payable ? `${payable.supplier_name} · Sisa ${formatIdr(payable.balance_due)} dari ${formatIdr(payable.total_amount)}` : undefined}
        footer={
          <>
            {payable && onPayNow && payable.payment_status !== "LUNAS" ? (
              <ActionButton type="button" onClick={() => onPayNow(payable)}>Bayar / Cicil</ActionButton>
            ) : null}
            <ActionButton type="button" variant="secondary" onClick={onClose}>Tutup</ActionButton>
          </>
        }
      >
        <div className="space-y-3">
          <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          {q.isLoading ? <SkeletonBlock className="h-32 w-full" /> : q.isError ? <ErrorState message={q.error.message} onRetry={() => void q.refetch()} /> : !(q.data?.data.length) ? (
            <p className="rounded-xl border border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">Belum ada riwayat pembayaran untuk nota ini.</p>
          ) : (
            <div className="space-y-2">
              {q.data.data.map((p) => (
                <div key={p.id} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[var(--text)]">{p.payment_method_name ?? "Metode Bayar"}</span>
                        {p.is_reversal ? <StatusBadge label="Pembalik" tone="danger" /> : null}
                        {p.reversed_by_id ? <StatusBadge label="Sudah Dibalik" tone="neutral" /> : null}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">{formatHumanDateTime(p.paid_at)} · {p.created_by_name ?? "Sistem"}{p.notes ? ` · ${p.notes}` : ""}</p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                        Sisa setelah transaksi: {formatIdr(p.remaining_balance)} ({PAY_STATUS_META[p.resulting_payment_status]?.label ?? p.resulting_payment_status})
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className={`font-mono text-sm font-bold tabular-nums ${p.is_reversal ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"}`}>
                        {p.is_reversal ? `+ ${formatIdr(String(Math.abs(Number(p.amount))))}` : `- ${formatIdr(p.amount)}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {p.proof_asset_id ? (
                          <button type="button" onClick={() => void openProof(p.id)} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-[10px] font-semibold text-[var(--primary)]">
                            <ExternalLink className="h-3 w-3" /> Bukti
                          </button>
                        ) : null}
                        {canReverse && !p.is_reversal && !p.reversed_by_id ? (
                          <button type="button" onClick={() => { setRevTarget(p); setReason(""); }} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-[10px] font-semibold text-[var(--danger-fg)]">
                            <RotateCcw className="h-3 w-3" /> Balik
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  {revTarget?.id === p.id ? (
                    <div className="space-y-2 border-t border-[var(--border)] pt-2">
                      <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan pembalikan (min. 5 karakter)..." className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs" />
                      <div className="flex justify-end gap-2">
                        <ActionButton type="button" variant="secondary" onClick={() => setRevTarget(null)}>Batal</ActionButton>
                        <ActionButton type="button" disabled={reason.trim().length < 5} onClick={() => setConfirmOpen(true)}>Konfirmasi Balik</ActionButton>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </DetailDrawer>
      <ConfirmDialog open={confirmOpen} title="Balik Pembayaran Supplier?" description="Entri pembalik negatif akan dicatat di riwayat AP dan kas masuk pembalik dicatat di buku kas bisnis." confirmLabel="Ya, Balik" loading={revMut.isPending} onCancel={() => setConfirmOpen(false)} onConfirm={() => revMut.mutate()} />
    </>
  );
}
