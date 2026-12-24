"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatIdr, StatusBadge } from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useState, type FormEvent } from "react";
import {
  fetchInventoryRefs,
  listSupplierPayables,
  recordSupplierPayment,
  type SupplierPayableDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type PayableRow = SupplierPayableDto & Record<string, unknown>;

export function SupplierPayablesTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const canManage = activeRole === "OWNER" || activeRole === "ADMIN_OUTLET";

  const [page, setPage] = useState(1);
  const [includeSettled, setIncludeSettled] = useState(false);
  const [selectedPo, setSelectedPo] = useState<SupplierPayableDto | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId && canManage),
  });

  const payablesQuery = useQuery({
    queryKey: ["inventory", "payables", activeTenantId, page, includeSettled],
    queryFn: () =>
      listSupplierPayables({ page, per_page: 20, include_settled: includeSettled }),
    enabled: Boolean(activeTenantId && canManage),
  });

  const payMut = useMutation({
    mutationFn: (p: { poId: string; pmId: string; amt: string; note?: string }) =>
      recordSupplierPayment(p.poId, {
        payment_method_id: p.pmId,
        amount: p.amt,
        notes: p.note ?? null,
      }),
    onSuccess: () => {
      setSelectedPo(null);
      setAmount("");
      setNotes("");
      setFormErr(null);
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
    },
    onError: (err) =>
      setFormErr(err instanceof Error ? err.message : "Gagal mencatat pembayaran supplier."),
  });

  if (!canManage) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        Pengelolaan Hutang Supplier (Accounts Payable) hanya dapat diakses oleh peran{" "}
        <strong>OWNER</strong> dan <strong>ADMIN_OUTLET</strong>.
      </div>
    );
  }

  function handlePay(e: FormEvent) {
    e.preventDefault();
    if (!selectedPo || !paymentMethodId || !amount || Number(amount) <= 0) {
      setFormErr("Metode pembayaran dan nominal valid wajib diisi.");
      return;
    }
    setFormErr(null);
    payMut.mutate({
      poId: selectedPo.purchase_order_id,
      pmId: paymentMethodId,
      amt: amount.trim(),
      note: notes.trim() || undefined,
    });
  }

  const columns: CraftTableProps<PayableRow>["columns"] = [
    { key: "po_number", label_id: "No. PO", label_en: "PO No.", sortable: true },
    { key: "supplier_name", label_id: "Supplier", label_en: "Supplier", sortable: true },
    {
      key: "due_date",
      label_id: "Jatuh Tempo",
      label_en: "Due Date",
      render: (_v: unknown, row: PayableRow) => (
        <div className="flex items-center gap-1.5 text-xs tabular-nums">
          <span>{row.due_date ?? "-"}</span>
          {row.is_overdue ? <StatusBadge label="Jatuh Tempo" tone="danger" /> : null}
        </div>
      ),
    },
    {
      key: "payment_status",
      label_id: "Status",
      label_en: "Status",
      render: (val: unknown) => (
        <StatusBadge
          label={String(val)}
          tone={val === "LUNAS" ? "success" : val === "PARTIAL" ? "info" : "warning"}
          dot
        />
      ),
    },
    {
      key: "total_amount",
      label_id: "Total Tagihan",
      label_en: "Total",
      render: (val: unknown) => (
        <span className="font-mono tabular-nums">{formatIdr(String(val))}</span>
      ),
    },
    {
      key: "balance_due",
      label_id: "Sisa Hutang",
      label_en: "Balance Due",
      render: (val: unknown) => (
        <span className="font-mono font-semibold tabular-nums">{formatIdr(String(val))}</span>
      ),
    },
    {
      key: "purchase_order_id",
      label_id: "Aksi",
      label_en: "Action",
      render: (_v: unknown, row: PayableRow) =>
        row.payment_status !== "LUNAS" ? (
          <button
            type="button"
            onClick={() => {
              setSelectedPo(row);
              setAmount(row.balance_due);
              setFormErr(null);
            }}
            className="rounded-lg bg-[var(--primary)] px-3 py-1 text-xs font-semibold text-white"
          >
            Bayar / Cicil
          </button>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">Lunas</span>
        ),
    },
  ];

  const rows = (payablesQuery.data?.data ?? []) as PayableRow[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-semibold">
          Daftar Hutang Supplier TEMPO / PARTIAL (Tersinkron Buku Kas SUPPLIER_PAYMENT)
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={includeSettled}
            onChange={(e) => {
              setPage(1);
              setIncludeSettled(e.target.checked);
            }}
          />
          Tampilkan yang sudah LUNAS
        </label>
      </div>

      {selectedPo ? (
        <form
          onSubmit={handlePay}
          className="space-y-3 rounded-xl border border-[var(--primary)] bg-[var(--surface)] p-4"
        >
          <div className="text-sm font-semibold">
            Bayar Hutang {selectedPo.po_number} — {selectedPo.supplier_name} (Sisa:{" "}
            {formatIdr(selectedPo.balance_due)})
          </div>
          {formErr ? (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formErr}
            </div>
          ) : null}
          <div className="grid gap-3 md:grid-cols-3">
            <select
              value={paymentMethodId}
              onChange={(e) => setPaymentMethodId(e.target.value)}
              required
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Metode Pembayaran --</option>
              {(refsQuery.data?.paymentMethods ?? []).map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="0.0001"
              placeholder="Nominal Bayar (Rp)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 font-mono text-sm tabular-nums"
            />
            <input
              type="text"
              placeholder="Catatan pembayaran (opsional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={payMut.isPending}
              className="rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {payMut.isPending ? "Memproses..." : "Simpan Pembayaran"}
            </button>
            <button
              type="button"
              onClick={() => setSelectedPo(null)}
              className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs"
            >
              Batal
            </button>
          </div>
        </form>
      ) : null}

      {payablesQuery.isError ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          <div>Gagal memuat daftar hutang supplier.</div>
          <button
            type="button"
            onClick={() => void payablesQuery.refetch()}
            className="mt-2 rounded-lg border border-red-400 px-3 py-1 text-xs font-semibold"
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <CraftTable<PayableRow>
          tableId="tenant-supplier-payables"
          tier="enterprise"
          language="id"
          data={rows}
          columns={columns}
          isLoading={payablesQuery.isLoading}
          searchPlaceholder="Cari nomor PO atau nama supplier..."
          emptyMessage="Tidak ada hutang supplier TEMPO / PARTIAL aktif."
        />
      )}

      <div className="flex items-center justify-end gap-2 text-xs text-[var(--text-muted)]">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="rounded-lg border border-[var(--border)] px-3 py-1 disabled:opacity-40"
        >
          Sebelumnya
        </button>
        <span>Halaman {page}</span>
        <button
          type="button"
          disabled={page * 20 >= (payablesQuery.data?.meta?.total ?? 0)}
          onClick={() => setPage((p) => p + 1)}
          className="rounded-lg border border-[var(--border)] px-3 py-1 disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
