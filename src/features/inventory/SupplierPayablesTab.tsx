"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  ErrorState,
  formatIdr,
  ItemThumbnail,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  fetchInventoryRefs,
  listSupplierPayables,
  recordSupplierPayment,
  type SupplierPayableDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  getDueCountdown,
  PAY_STATUS_META,
  sumDecimalStrings,
  type FeedbackState,
} from "./inventory-labels";
import { PurchaseDetailDrawer } from "./PurchaseDetailDrawer";

type PayableRow = SupplierPayableDto & Record<string, unknown>;

export function SupplierPayablesTab({
  readOnlySummary = false,
}: {
  /** When mounted inside `/inventory`, displays a read-only summary linking to `/finance/payables-ar`. */
  readOnlySummary?: boolean;
} = {}) {
  const qc = useQueryClient();
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const canManage =
    activeRole === "OWNER" ||
    activeRole === "ADMIN_OUTLET" ||
    activeRole === "FINANCE_ADMIN";
  const canPay = canManage && !readOnlySummary;

  const [includeSettled, setIncludeSettled] = useState(false);
  const [detailPoId, setDetailPoId] = useState<string | null>(null);
  const [selectedPo, setSelectedPo] = useState<SupplierPayableDto | null>(null);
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
    queryKey: ["inventory", "payables", activeTenantId, activeOutletId ?? "all", includeSettled],
    queryFn: () =>
      listSupplierPayables({
        page: 1,
        per_page: 100,
        outlet_id: outletIdParam,
        include_settled: includeSettled,
      }),
    enabled: Boolean(activeTenantId && canManage),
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
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "purchase-detail"] });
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

  const rows = (payablesQuery.data?.data ?? []) as PayableRow[];

  const filterChips = useMemo(() => {
    const partialCnt = rows.filter((p) => p.payment_status === "PARTIAL").length;
    const tempoCnt = rows.filter((p) => p.payment_status === "TEMPO").length;
    const lunasCnt = rows.filter((p) => p.payment_status === "LUNAS").length;
    const overdueCnt = rows.filter((p) => p.is_overdue).length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: rows.length, filterFn: () => true },
      ...(overdueCnt > 0
        ? [{ id: "OVERDUE", label_id: "Lewat Tempo", label_en: "Overdue", count: overdueCnt, filterFn: (r: PayableRow) => Boolean(r.is_overdue) }]
        : []),
      ...(tempoCnt > 0
        ? [{ id: "TEMPO", label_id: "Tempo", label_en: "Credit", count: tempoCnt, filterFn: (r: PayableRow) => r.payment_status === "TEMPO" }]
        : []),
      ...(partialCnt > 0
        ? [{ id: "PARTIAL", label_id: "Sebagian", label_en: "Partial", count: partialCnt, filterFn: (r: PayableRow) => r.payment_status === "PARTIAL" }]
        : []),
      ...(lunasCnt > 0
        ? [{ id: "LUNAS", label_id: "Lunas", label_en: "Paid", count: lunasCnt, filterFn: (r: PayableRow) => r.payment_status === "LUNAS" }]
        : []),
    ];
  }, [rows]);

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

  const columns: CraftTableProps<PayableRow>["columns"] = [
    {
      key: "po_number",
      label_id: "No. Pembelian & Produk",
      label_en: "PO & Items",
      sortable: true,
      render: (_v, row) => {
        const first = row.items_preview?.[0];
        const extra = Math.max(0, (row.item_count ?? 0) - 1);
        return (
          <div className="flex items-center gap-3">
            <ItemThumbnail
              src={first?.image_url}
              alt={first?.item_name ?? row.po_number}
              itemType={first?.item_type}
              size="md"
            />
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
      label_id: "Supplier & Kontak",
      label_en: "Supplier",
      sortable: true,
      render: (_v, row) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[var(--text)]">{row.supplier_name}</p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            {row.supplier_contact_name ? `${row.supplier_contact_name} · ` : ""}
            {row.supplier_phone ?? row.supplier_code}
          </p>
        </div>
      ),
    },
    {
      key: "due_date",
      label_id: "Jatuh Tempo",
      label_en: "Due Date",
      sortable: true,
      render: (_v: unknown, row: PayableRow) => {
        const due = getDueCountdown(row.due_date, row.payment_status);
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
      sortable: true,
      filterType: "select",
      render: (val: unknown) => {
        const key = String(val);
        const meta = PAY_STATUS_META[key] ?? { label: key, tone: "neutral" as const };
        return <StatusBadge label={meta.label} tone={meta.tone} dot />;
      },
    },
    {
      key: "balance_due",
      label_id: "Sisa Hutang / Total",
      label_en: "Balance Due",
      align: "right",
      sortable: true,
      render: (_v, row) => (
        <div className="text-right font-mono tabular-nums">
          <p className="text-xs font-bold text-[var(--text)]">{formatIdr(row.balance_due)}</p>
          <p className="text-[11px] text-[var(--text-muted)]">dari {formatIdr(row.total_amount)}</p>
        </div>
      ),
    },
  ];

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const unpaidRows = rows.filter((r) => r.payment_status !== "LUNAS");
  const overdueCnt = rows.filter((r) => r.is_overdue).length;
  const totalBalanceStr = sumDecimalStrings(unpaidRows.map((r) => r.balance_due));

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard label="Nota Belum Lunas" value={unpaidRows.length} tone="neutral" loading={payablesQuery.isLoading} />
            <StatCard label="Total Sisa Hutang" value={formatIdr(totalBalanceStr)} tone="primary" loading={payablesQuery.isLoading} />
            <StatCard
              label="Lewat Jatuh Tempo"
              value={overdueCnt}
              tone={overdueCnt > 0 ? "danger" : "success"}
              pulse={overdueCnt > 0}
              loading={payablesQuery.isLoading}
            />
          </div>

          <SurfaceCard className="p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={includeSettled}
                onChange={(e) => setIncludeSettled(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Tampilkan yang sudah Lunas
            </label>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="payables"
            title="Panduan Hutang Supplier"
            summary="Menampilkan nota pembelian yang belum dibayar penuh (Tempo atau Sebagian). Klik baris untuk melihat kontak supplier, produk, dan riwayat cicilan."
            compact
            defaultOpen
            items={[
              { term: "Cicilan & Pelunasan", description: "Setiap pembayaran dicatat otomatis ke buku kas bisnis tanpa menggandakan beban di Laba Rugi." },
              { term: "Sisa Hutang", description: "Total Tagihan dikurangi seluruh pembayaran yang sudah masuk." },
            ]}
          />
        </>
      }
    >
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

      {readOnlySummary ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/8 px-4 py-3 text-xs text-[var(--text)]">
          <span>
            <strong>Ringkasan Read-Only:</strong> Pelunasan dan pencicilan tagihan supplier{" "}
            <span className="font-mono font-semibold">TEMPO</span> kini terpusat di modul{" "}
            <strong>Keuangan → Utang &amp; Piutang</strong>.
          </span>
          <Link
            href="/finance/payables-ar"
            className="inline-flex min-h-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] px-3 text-[11px] font-semibold text-[var(--primary-fg)] transition hover:opacity-90"
          >
            Buka di Keuangan →
          </Link>
        </div>
      ) : null}

      {canPay && selectedPo ? (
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
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        filterChips={filterChips}
        onRowClick={(row) => setDetailPoId(row.purchase_order_id)}
        onRefresh={() => void payablesQuery.refetch()}
        actions={(row) => (
          <RowActions
            onView={() => setDetailPoId(row.purchase_order_id)}
            viewLabel="Lihat detail supplier & pembelian"
            primaryAction={
              canPay && row.payment_status !== "LUNAS" ? (
                <ActionButton
                  type="button"
                  onClick={() => {
                    setSelectedPo(row);
                    setAmount(row.balance_due);
                    setFeedback(null);
                  }}
                  className="h-8 rounded-lg px-2.5 text-[11px]"
                >
                  Bayar
                </ActionButton>
              ) : null
            }
          />
        )}
      />

      <PurchaseDetailDrawer
        auth={auth}
        purchaseId={detailPoId}
        onClose={() => setDetailPoId(null)}
        onPayNow={
          canPay
            ? (poId, balanceDue) => {
                const match = rows.find((r) => r.purchase_order_id === poId);
                setDetailPoId(null);
                if (match) {
                  setSelectedPo(match);
                  setAmount(balanceDue);
                  setFeedback(null);
                }
              }
            : undefined
        }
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
    </InventoryTabLayout>
  );
}
