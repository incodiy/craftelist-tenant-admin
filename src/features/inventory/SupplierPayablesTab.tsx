"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  EmptyState,
  ErrorState,
  formatIdr,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  fetchInventoryRefs,
  listSupplierPayables,
  listSupplierPayments,
  recordSupplierPayment,
  type SupplierPayableDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  formatHumanDateTime,
  PAY_STATUS_META,
  type FeedbackState,
} from "./inventory-labels";

type PayableRow = SupplierPayableDto & Record<string, unknown>;

export function SupplierPayablesTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const canManage = activeRole === "OWNER" || activeRole === "ADMIN_OUTLET";

  const [includeSettled, setIncludeSettled] = useState(false);
  const [selectedPo, setSelectedPo] = useState<SupplierPayableDto | null>(null);
  const [historyPo, setHistoryPo] = useState<SupplierPayableDto | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId && canManage),
  });

  const payablesQuery = useQuery({
    queryKey: ["inventory", "payables", activeTenantId, includeSettled],
    queryFn: () => listSupplierPayables({ page: 1, per_page: 100, include_settled: includeSettled }),
    enabled: Boolean(activeTenantId && canManage),
  });

  const historyQuery = useQuery({
    queryKey: ["inventory", "payable-history", activeTenantId, historyPo?.purchase_order_id],
    queryFn: () => listSupplierPayments(historyPo!.purchase_order_id),
    enabled: Boolean(activeTenantId && canManage && historyPo),
  });

  const payMut = useMutation({
    mutationFn: () =>
      recordSupplierPayment(selectedPo!.purchase_order_id, {
        payment_method_id: paymentMethodId,
        amount: amount.trim(),
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setConfirmOpen(false);
      setSelectedPo(null);
      setAmount("");
      setPaymentMethodId("");
      setNotes("");
      setFeedback({ kind: "success", text: "Pembayaran hutang supplier berhasil dicatat ke buku kas." });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
    },
    onError: (err) => {
      setConfirmOpen(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mencatat pembayaran supplier.",
      });
    },
  });

  if (!canManage) {
    return (
      <SurfaceCard className="border-[var(--warning)]/40 bg-[var(--warning-bg)] text-sm text-[var(--warning-fg)]">
        Pengelolaan Hutang Supplier hanya dapat diakses oleh peran <strong>Owner</strong> dan{" "}
        <strong>Admin Outlet</strong>.
      </SurfaceCard>
    );
  }

  function handlePayRequest(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!selectedPo || !paymentMethodId || !amount || Number(amount) <= 0) {
      setFeedback({ kind: "error", text: "Metode pembayaran dan nominal valid wajib diisi." });
      return;
    }
    setConfirmOpen(true);
  }

  const pmMap = new Map((refsQuery.data?.paymentMethods ?? []).map((pm) => [pm.id, pm.name]));

  const columns: CraftTableProps<PayableRow>["columns"] = [
    {
      key: "po_number",
      label_id: "No. Pembelian",
      label_en: "PO No.",
      sortable: true,
      render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
    },
    { key: "supplier_name", label_id: "Supplier", label_en: "Supplier", sortable: true },
    {
      key: "due_date",
      label_id: "Jatuh Tempo",
      label_en: "Due Date",
      sortable: true,
      render: (_v: unknown, row: PayableRow) => (
        <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
          <span>{row.due_date ?? "—"}</span>
          {row.is_overdue ? <StatusBadge label="Lewat Tempo" tone="danger" /> : null}
        </div>
      ),
    },
    {
      key: "payment_status",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      filterType: "select",
      render: (val: unknown) => {
        const key = String(val);
        const meta = PAY_STATUS_META[key] ?? { label: key, tone: "neutral" as const };
        return <StatusBadge label={meta.label} tone={meta.tone} dot />;
      },
    },
    {
      key: "total_amount",
      label_id: "Total Tagihan",
      label_en: "Total",
      align: "right",
      sortable: true,
      render: (val: unknown) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(val))}</span>,
    },
    {
      key: "balance_due",
      label_id: "Sisa Hutang",
      label_en: "Balance Due",
      align: "right",
      sortable: true,
      render: (val: unknown) => (
        <span className="font-mono text-xs font-semibold tabular-nums">{formatIdr(String(val))}</span>
      ),
    },
  ];

  const rows = (payablesQuery.data?.data ?? []) as PayableRow[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">Daftar Hutang Supplier</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Setiap pelunasan atau cicilan otomatis tersinkron ke buku kas bisnis.
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
          <input
            type="checkbox"
            checked={includeSettled}
            onChange={(e) => setIncludeSettled(e.target.checked)}
            className="h-4 w-4 accent-[var(--primary)]"
          />
          Tampilkan yang sudah Lunas
        </label>
      </div>

      {refsQuery.isError ? (
        <ErrorState message={refsQuery.error.message} onRetry={() => void refsQuery.refetch()} />
      ) : null}

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {selectedPo ? (
        <SurfaceCard className="space-y-3 border-[var(--primary)]/40">
          <div className="text-sm font-bold text-[var(--text)]">
            Bayar Hutang {selectedPo.po_number} — {selectedPo.supplier_name} (Sisa:{" "}
            {formatIdr(selectedPo.balance_due)})
          </div>
          <form onSubmit={handlePayRequest} className="grid gap-3 md:grid-cols-3 md:items-end">
            <CraftSelect
              id="payable-pm"
              label="Metode Pembayaran"
              value={paymentMethodId}
              onChange={setPaymentMethodId}
              placeholder="Pilih metode pembayaran"
              options={(refsQuery.data?.paymentMethods ?? []).map((pm) => ({
                value: pm.id,
                label: pm.name,
              }))}
            />
            <div className="space-y-1.5">
              <label htmlFor="payable-amount" className="block text-xs font-semibold text-[var(--text)]">
                Nominal Bayar (Rp)
              </label>
              <input
                id="payable-amount"
                type="number"
                min="1"
                step="0.0001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="payable-notes" className="block text-xs font-semibold text-[var(--text)]">
                Catatan (opsional)
              </label>
              <input
                id="payable-notes"
                type="text"
                placeholder="Mis. Transfer cicilan ke-2"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-2 md:col-span-3">
              <ActionButton type="submit" disabled={payMut.isPending}>
                Lanjutkan Pembayaran
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={() => setSelectedPo(null)}>
                Batal
              </ActionButton>
            </div>
          </form>
        </SurfaceCard>
      ) : null}

      {historyPo ? (
        <SurfaceCard className="space-y-3 border-[var(--border)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--text)]">
              Riwayat Pembayaran: {historyPo.po_number} ({historyPo.supplier_name})
            </h3>
            <ActionButton type="button" variant="secondary" onClick={() => setHistoryPo(null)} className="h-8 text-xs">
              Tutup
            </ActionButton>
          </div>
          {historyQuery.isLoading ? <SkeletonBlock className="h-16 w-full" /> : null}
          {historyQuery.isError ? (
            <ErrorState message={historyQuery.error.message} onRetry={() => void historyQuery.refetch()} />
          ) : null}
          {!historyQuery.isLoading && !historyQuery.isError && (historyQuery.data?.data.length ?? 0) === 0 ? (
            <EmptyState
              title="Belum ada pembayaran"
              description="Belum ada transaksi cicilan atau pelunasan yang tercatat untuk pembelian ini."
            />
          ) : null}
          {(historyQuery.data?.data ?? []).map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 py-2 text-xs"
            >
              <div>
                <p className="font-semibold text-[var(--text)]">
                  {pmMap.get(p.payment_method_id) ?? "Metode Pembayaran"}
                </p>
                <p className="text-[var(--text-muted)]">{formatHumanDateTime(p.paid_at)}</p>
              </div>
              <span className="font-mono font-bold tabular-nums">{formatIdr(p.amount)}</span>
            </div>
          ))}
        </SurfaceCard>
      ) : null}

      {payablesQuery.isError ? (
        <ErrorState message={payablesQuery.error.message} onRetry={() => void payablesQuery.refetch()} />
      ) : null}

      <CraftTable<PayableRow>
        tableId="tenant-supplier-payables"
        tier="enterprise"
        language="id"
        data={rows}
        columns={columns}
        isLoading={payablesQuery.isLoading}
        searchPlaceholder="Cari nomor pembelian atau nama supplier..."
        emptyMessage="Tidak ada hutang supplier aktif."
        enableExport
        exportFilename="craftelist-supplier-payables"
        enableColumnToggle
        onRefresh={() => void payablesQuery.refetch()}
        actions={(row) => (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setHistoryPo(row);
                setSelectedPo(null);
              }}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
            >
              Riwayat
            </button>
            {row.payment_status !== "LUNAS" ? (
              <ActionButton
                type="button"
                onClick={() => {
                  setSelectedPo(row);
                  setHistoryPo(null);
                  setAmount(row.balance_due);
                  setFeedback(null);
                }}
                className="h-8 rounded-lg px-2.5 text-[11px]"
              >
                Bayar
              </ActionButton>
            ) : null}
          </div>
        )}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Pembayaran Supplier?"
        description={
          selectedPo
            ? `Pembayaran sebesar ${formatIdr(amount)} untuk ${selectedPo.po_number} akan dicatat permanen ke buku kas bisnis.`
            : ""
        }
        confirmLabel="Ya, Simpan"
        loading={payMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => payMut.mutate()}
      />
    </div>
  );
}
