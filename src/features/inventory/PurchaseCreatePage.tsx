"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ArrowLeft,
  CraftSelect,
  ErrorState,
  MoneyText,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { listInventoryItems, type MasterRefItem } from "@/lib/f3-api";
import { createPurchase, type PurchasePaymentStatus } from "@/lib/f4-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  PAY_STATUS_META,
  PAY_STATUS_OPTIONS,
  sumDecimalStrings,
  type FeedbackState,
} from "./inventory-labels";
import { PurchaseItemLineCard, type DraftPurchaseLine } from "./PurchaseItemLineCard";

function makeEmptyLine(seq: number): DraftPurchaseLine {
  return {
    key: `line-${seq}`,
    inventory_item_id: "",
    storage_location_id: "",
    lot_code: "",
    qty_purchased: "1",
    qty_base_received: "",
    pack_price: "",
    actual_total_cost: "",
    expiry_date: "",
    update_reference_cost: true,
  };
}

export function PurchaseCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const today = new Date().toISOString().slice(0, 10);

  const [outletId, setOutletId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(today);
  const [payStatus, setPayStatus] = useState<PurchasePaymentStatus>("LUNAS");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftPurchaseLine[]>([makeEmptyLine(1)]);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const ready = Boolean(accessToken && activeTenantId);

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=50", { method: "GET" }, auth),
    enabled: ready,
  });
  const suppliersQ = useQuery({
    queryKey: ["tenant", "masters", "suppliers", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/suppliers?page=1&per_page=50", { method: "GET" }, auth),
    enabled: ready,
  });
  const locsQ = useQuery({
    queryKey: ["tenant", "masters", "storage-locations", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/storage-locations?page=1&per_page=50", { method: "GET" }, auth),
    enabled: ready,
  });
  const itemsQ = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: ready,
  });
  const pmQ = useQuery({
    queryKey: ["tenant", "masters", "payment-methods", activeTenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/payment-methods?page=1&per_page=50", { method: "GET" }, auth),
    enabled: ready,
  });

  const totalCostStr = sumDecimalStrings(lines.map((l) => l.actual_total_cost));
  const paidPreview =
    payStatus === "LUNAS" ? totalCostStr : payStatus === "TEMPO" ? "0.0000" : paidAmount.trim() || "0";
  const remainingPreview =
    payStatus === "LUNAS"
      ? "0.0000"
      : payStatus === "TEMPO"
        ? totalCostStr
        : sumDecimalStrings([totalCostStr, `-${paidAmount.trim() || "0"}`]);

  const refError = outletsQ.error ?? suppliersQ.error ?? locsQ.error ?? itemsQ.error ?? pmQ.error;

  const saveMut = useMutation({
    mutationFn: () =>
      createPurchase(auth, {
        outlet_id: outletId,
        supplier_id: supplierId,
        purchase_date: purchaseDate,
        payment_status: payStatus,
        paid_amount: payStatus === "PARTIAL" ? paidAmount.trim() : undefined,
        payment_method_id: payStatus === "TEMPO" ? null : paymentMethodId || null,
        due_date: payStatus === "LUNAS" ? null : dueDate || null,
        items: lines.map((l) => ({
          inventory_item_id: l.inventory_item_id,
          storage_location_id: l.storage_location_id,
          lot_code: l.lot_code.trim(),
          qty_purchased: l.qty_purchased.trim(),
          qty_base_received: l.qty_base_received.trim(),
          pack_price: l.pack_price.trim() || l.actual_total_cost.trim(),
          actual_total_cost: l.actual_total_cost.trim(),
          expiry_date: l.expiry_date || null,
          update_reference_cost: l.update_reference_cost,
        })),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["finance"] });
      router.push("/inventory?tab=purchases");
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mencatat pembelian." });
    },
  });

  function updateLine(key: string, patch: Partial<DraftPurchaseLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!outletId || !supplierId || !purchaseDate) {
      setFeedback({ kind: "error", text: "Outlet, pemasok, dan tanggal pembelian wajib diisi." });
      return;
    }
    if (payStatus !== "TEMPO" && !paymentMethodId) {
      setFeedback({ kind: "error", text: "Metode pembayaran wajib dipilih untuk status Lunas atau Sebagian." });
      return;
    }
    for (const [idx, l] of lines.entries()) {
      if (!l.inventory_item_id || !l.storage_location_id || !l.lot_code.trim()) {
        setFeedback({ kind: "error", text: `Baris ${idx + 1}: item, lokasi simpan, dan kode lot wajib diisi.` });
        return;
      }
      if (!l.qty_base_received.trim() || !l.actual_total_cost.trim()) {
        setFeedback({ kind: "error", text: `Baris ${idx + 1}: qty diterima dan total biaya aktual wajib diisi.` });
        return;
      }
      if (l.expiry_date && l.expiry_date < today) {
        setFeedback({ kind: "error", text: `Baris ${idx + 1}: tanggal kedaluwarsa tidak boleh sudah lewat.` });
        return;
      }
    }
    saveMut.mutate();
  }

  if (!ready) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] underline">
            masuk terlebih dahulu
          </Link>{" "}
          untuk mencatat pembelian bahan.
        </p>
      </SurfaceCard>
    );
  }

  const payMeta = PAY_STATUS_META[payStatus] ?? { label: payStatus, tone: "neutral" as const };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <Link
          href="/inventory?tab=purchases"
          className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Pembelian Bahan
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">Catat Pembelian Bahan Baru</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Penerbitan lot FEFO baru dan sinkronisasi otomatis ke buku kas bisnis.
        </p>
      </div>

      {refError ? (
        <ErrorState
          message={refError instanceof Error ? refError.message : "Gagal memuat data referensi pembelian."}
          onRetry={() => {
            void outletsQ.refetch();
            void suppliersQ.refetch();
            void locsQ.refetch();
            void itemsQ.refetch();
            void pmQ.refetch();
          }}
        />
      ) : null}

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <SurfaceCard className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text)]">Informasi Header Pembelian</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <CraftSelect
                id="po-outlet"
                label="Outlet Penerima"
                value={outletId}
                onChange={setOutletId}
                placeholder="Pilih outlet..."
                options={(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
              />
              <CraftSelect
                id="po-supplier"
                label="Pemasok"
                value={supplierId}
                onChange={setSupplierId}
                placeholder="Pilih pemasok..."
                options={(suppliersQ.data?.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
              />
              <div className="space-y-1.5">
                <label htmlFor="po-date" className="block text-xs font-semibold text-[var(--text)]">
                  Tanggal Pembelian
                </label>
                <input
                  id="po-date"
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  required
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                />
              </div>
              <CraftSelect
                id="po-pay-status"
                label="Status Pembayaran"
                value={payStatus}
                onChange={(v) => setPayStatus(v as PurchasePaymentStatus)}
                options={PAY_STATUS_OPTIONS}
              />
              {payStatus !== "TEMPO" ? (
                <CraftSelect
                  id="po-pay-method"
                  label="Metode Pembayaran"
                  value={paymentMethodId}
                  onChange={setPaymentMethodId}
                  placeholder="Pilih metode bayar..."
                  options={(pmQ.data?.data ?? []).map((pm) => ({ value: pm.id, label: pm.name }))}
                />
              ) : null}
              {payStatus === "PARTIAL" ? (
                <div className="space-y-1.5">
                  <label htmlFor="po-paid-amt" className="block text-xs font-semibold text-[var(--text)]">
                    Nominal Dibayar Awal (Rp)
                  </label>
                  <input
                    id="po-paid-amt"
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    required
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                  />
                </div>
              ) : null}
              {payStatus !== "LUNAS" ? (
                <div className="space-y-1.5">
                  <label htmlFor="po-due-date" className="block text-xs font-semibold text-[var(--text)]">
                    Tanggal Jatuh Tempo
                  </label>
                  <input
                    id="po-due-date"
                    type="date"
                    value={dueDate}
                    min={purchaseDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                  />
                </div>
              ) : null}
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--text)]">Rincian Item &amp; Lot FEFO</h2>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => {
                  setLines((prev) => [...prev, makeEmptyLine(lineSeq)]);
                  setLineSeq((s) => s + 1);
                }}
              >
                + Tambah Baris Item
              </ActionButton>
            </div>
            <div className="space-y-4">
              {lines.map((line, idx) => (
                <PurchaseItemLineCard
                  key={line.key}
                  line={line}
                  index={idx}
                  today={today}
                  canRemove={lines.length > 1}
                  items={itemsQ.data?.data ?? []}
                  locations={locsQ.data?.data ?? []}
                  onChange={(patch) => updateLine(line.key, patch)}
                  onRemove={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                />
              ))}
            </div>
          </SurfaceCard>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <SurfaceCard className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text)]">Ringkasan Pembelian</h2>
              <StatusBadge label={payMeta.label} tone={payMeta.tone} dot />
            </div>
            <div className="space-y-2 border-y border-[var(--border)] py-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Jumlah Baris Lot</span>
                <span className="font-mono font-semibold tabular-nums">{lines.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Total Tagihan</span>
                <MoneyText value={totalCostStr} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Dibayar Saat Ini</span>
                <MoneyText value={paidPreview} />
              </div>
              <div className="flex items-center justify-between font-bold">
                <span>Sisa Hutang</span>
                <MoneyText value={remainingPreview} />
              </div>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {payStatus === "TEMPO"
                ? "Seluruh nilai dicatat sebagai hutang supplier tanpa memotong kas saat ini."
                : "Pembayaran awal akan tercatat otomatis di riwayat bayar supplier dan buku kas bisnis."}
            </p>
            <div className="flex flex-col gap-2">
              <ActionButton type="submit" disabled={saveMut.isPending} className="w-full justify-center">
                {saveMut.isPending ? "Menyimpan..." : "Simpan Pembelian & Terbitkan Lot"}
              </ActionButton>
              <Link
                href="/inventory?tab=purchases"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
              >
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </div>
      </div>
    </form>
  );
}
