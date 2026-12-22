"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { listInventoryItems, type MasterRefItem } from "@/lib/f3-api";
import {
  createPurchase,
  listPurchases,
  type PurchasePaymentStatus,
} from "@/lib/f4-api";

export function PurchasesTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const [outletId, setOutletId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [locId, setLocId] = useState("");
  const [itemId, setItemId] = useState("");
  const [lotCode, setLotCode] = useState("");
  const [qtyBase, setQtyBase] = useState("100");
  const [totalCost, setTotalCost] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [payStatus, setPayStatus] = useState<PurchasePaymentStatus>("LUNAS");
  const [paidAmount, setPaidAmount] = useState("");
  const [updateRef, setUpdateRef] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const posQuery = useQuery({
    queryKey: ["tenant", "purchases", auth.tenantId],
    queryFn: () => listPurchases(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const suppliersQ = useQuery({
    queryKey: ["tenant", "masters", "suppliers", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/suppliers?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const locsQ = useQuery({
    queryKey: ["tenant", "masters", "storage-locations", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/storage-locations?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const itemsQ = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const createMut = useMutation({
    mutationFn: () =>
      createPurchase(auth, {
        outlet_id: outletId || outletsQ.data?.data[0]?.id || "",
        supplier_id: supplierId || suppliersQ.data?.data[0]?.id || "",
        purchase_date: today,
        payment_status: payStatus,
        paid_amount: payStatus === "PARTIAL" ? paidAmount.trim() : undefined,
        items: [
          {
            inventory_item_id: itemId || itemsQ.data?.data[0]?.id || "",
            qty_purchased: "1",
            qty_base_received: qtyBase.trim(),
            pack_price: totalCost.trim(),
            actual_total_cost: totalCost.trim(),
            update_reference_cost: updateRef,
            lot_code: lotCode.trim(),
            expiry_date: expiryDate || null,
            storage_location_id: locId || locsQ.data?.data[0]?.id || "",
          },
        ],
      }),
    onSuccess: () => {
      setLotCode("");
      setTotalCost("");
      setPaidAmount("");
      setMsg("Pembelian dicatat dan lot FEFO baru diterbitkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal mencatat pembelian."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    createMut.mutate();
  }

  return (
    <div className="space-y-5">
      <SurfaceCard>
        <h2 className="text-base font-semibold">Catat Pembelian & Terbitkan Lot FEFO</h2>
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-3">
          <select value={outletId || outletsQ.data?.data[0]?.id || ""} onChange={(e) => setOutletId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {(outletsQ.data?.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <select value={supplierId || suppliersQ.data?.data[0]?.id || ""} onChange={(e) => setSupplierId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {(suppliersQ.data?.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={locId || locsQ.data?.data[0]?.id || ""} onChange={(e) => setLocId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {(locsQ.data?.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <select value={itemId || itemsQ.data?.data[0]?.id || ""} onChange={(e) => setItemId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {(itemsQ.data?.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.sku_code} — {i.name}</option>)}
          </select>
          <input value={lotCode} onChange={(e) => setLotCode(e.target.value)} placeholder="Kode Lot (mis. LOT-001)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <input value={qtyBase} onChange={(e) => setQtyBase(e.target.value)} placeholder="Qty diterima (unit dasar)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <input value={totalCost} onChange={(e) => setTotalCost(e.target.value)} placeholder="Actual Total Cost (Rp)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} aria-label="Tanggal kedaluwarsa" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <select value={payStatus} onChange={(e) => setPayStatus(e.target.value as PurchasePaymentStatus)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            <option value="LUNAS">LUNAS</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="TEMPO">TEMPO</option>
          </select>
          {payStatus === "PARTIAL" ? (
            <input value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} placeholder="Nominal dibayar (Rp)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          ) : null}
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={updateRef} onChange={(e) => setUpdateRef(e.target.checked)} />
            Perbarui reference_unit_cost bahan
          </label>
          <ActionButton type="submit" disabled={createMut.isPending}>
            {createMut.isPending ? "Menyimpan..." : "Simpan Pembelian"}
          </ActionButton>
        </form>
        {msg ? <p className="mt-3 text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
      </SurfaceCard>

      {posQuery.isLoading ? <SkeletonBlock className="h-28 w-full" /> : null}
      {posQuery.isError ? <ErrorState message={posQuery.error.message} onRetry={() => void posQuery.refetch()} /> : null}
      {!posQuery.isLoading && !posQuery.isError && (posQuery.data?.data.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada pembelian" description="Catat pembelian bahan untuk menerbitkan lot FEFO pertama." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(posQuery.data?.data ?? []).map((po) => (
          <SurfaceCard key={po.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{po.po_number}</p>
                <p className="text-xs text-[var(--text-muted)]">{po.purchase_date}</p>
              </div>
              <StatusBadge label={po.payment_status} tone={po.payment_status === "LUNAS" ? "success" : "warning"} />
            </div>
            <div className="mt-3 flex justify-between text-xs">
              <span>Total: <MoneyText value={po.total_amount} /></span>
              <span>Dibayar: <MoneyText value={po.paid_amount} /></span>
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
