"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  MoneyText,
  StatCard,
  StatusBadge,
  SurfaceCard,
  type StatusTone,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { listInventoryItems, type MasterRefItem } from "@/lib/f3-api";
import {
  createPurchase,
  listPurchases,
  type PurchaseOrderDto,
  type PurchasePaymentStatus,
} from "@/lib/f4-api";

type PurchaseRow = PurchaseOrderDto & Record<string, unknown>;

const PAY_STATUS_OPTIONS = [
  { value: "LUNAS", label: "Lunas" },
  { value: "PARTIAL", label: "Dibayar Sebagian" },
  { value: "TEMPO", label: "Tempo / Hutang" },
];

const PAY_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  LUNAS: { label: "Lunas", tone: "success" },
  PARTIAL: { label: "Sebagian", tone: "warning" },
  TEMPO: { label: "Tempo", tone: "danger" },
};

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
      setMsg("Pembelian berhasil dicatat dan lot FEFO baru diterbitkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "purchases"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal mencatat pembelian."),
  });

  const purchases = posQuery.data?.data ?? [];
  const totalSpent = purchases.reduce((sum, p) => sum + Number(p.total_amount ?? 0), 0);
  const unpaidCount = purchases.filter((p) => p.payment_status !== "LUNAS").length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Transaksi Beli" value={purchases.length} tone="neutral" loading={posQuery.isLoading} />
        <StatCard
          label="Total Belanja Bahan"
          value={`Rp ${Math.round(totalSpent).toLocaleString("id-ID")}`}
          tone="primary"
          loading={posQuery.isLoading}
        />
        <StatCard
          label="Belum Lunas / Tempo"
          value={unpaidCount}
          tone={unpaidCount > 0 ? "warning" : "success"}
          pulse={unpaidCount > 0}
          loading={posQuery.isLoading}
        />
      </div>

      <SurfaceCard>
        <h2 className="text-base font-bold text-[var(--text)]">Catat Pembelian &amp; Terbitkan Lot FEFO</h2>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setMsg(null);
            createMut.mutate();
          }}
          className="mt-3 grid gap-3 md:grid-cols-3 md:items-end"
        >
          <CraftSelect id="po-outlet" label="Outlet" value={outletId || outletsQ.data?.data[0]?.id || ""} onChange={setOutletId} options={(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))} />
          <CraftSelect id="po-supplier" label="Pemasok" value={supplierId || suppliersQ.data?.data[0]?.id || ""} onChange={setSupplierId} options={(suppliersQ.data?.data ?? []).map((s) => ({ value: s.id, label: s.name }))} />
          <CraftSelect id="po-loc" label="Lokasi Simpan" value={locId || locsQ.data?.data[0]?.id || ""} onChange={setLocId} options={(locsQ.data?.data ?? []).map((l) => ({ value: l.id, label: l.name }))} />
          <CraftSelect id="po-item" label="Bahan / Item" value={itemId || itemsQ.data?.data[0]?.id || ""} onChange={setItemId} options={(itemsQ.data?.data ?? []).map((i) => ({ value: i.id, label: `${i.sku_code} — ${i.name}` }))} />
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--text)]">Kode Lot</label>
            <input value={lotCode} onChange={(e) => setLotCode(e.target.value)} placeholder="Mis. LOT-001" required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--text)]">Qty Diterima (unit dasar)</label>
            <input value={qtyBase} onChange={(e) => setQtyBase(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--text)]">Total Biaya Aktual (Rp)</label>
            <input value={totalCost} onChange={(e) => setTotalCost(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--text)]">Tanggal Kedaluwarsa</label>
            <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          </div>
          <CraftSelect id="po-pay-status" label="Status Bayar" value={payStatus} onChange={(v) => setPayStatus(v as PurchasePaymentStatus)} options={PAY_STATUS_OPTIONS} />
          {payStatus === "PARTIAL" ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Nominal Dibayar (Rp)</label>
              <input value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </div>
          ) : null}
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 text-xs font-medium">
            <input type="checkbox" checked={updateRef} onChange={(e) => setUpdateRef(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Perbarui biaya acuan bahan
          </label>
          <ActionButton type="submit" disabled={createMut.isPending} className="min-h-10">
            {createMut.isPending ? "Menyimpan..." : "+ Simpan Pembelian"}
          </ActionButton>
        </form>
        {msg ? <p className="mt-3 text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
      </SurfaceCard>

      {posQuery.isError ? <ErrorState message={posQuery.error.message} onRetry={() => void posQuery.refetch()} /> : null}

      <CraftTable<PurchaseRow>
        tableId="tenant-purchases-table"
        tier="enterprise"
        language="id"
        data={purchases as PurchaseRow[]}
        isLoading={posQuery.isLoading}
        searchPlaceholder="Cari nomor pembelian atau tanggal..."
        emptyMessage="Belum ada riwayat pembelian."
        enableExport
        exportFilename="craftelist-purchases"
        enableColumnToggle
        onRefresh={() => void posQuery.refetch()}
        columns={[
          {
            key: "po_number",
            label_id: "No. Pembelian",
            label_en: "PO Number",
            sortable: true,
            render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
          },
          {
            key: "purchase_date",
            label_id: "Tanggal",
            label_en: "Date",
            sortable: true,
            render: (v) => <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">{String(v)}</span>,
          },
          {
            key: "payment_status",
            label_id: "Status Bayar",
            label_en: "Payment Status",
            sortable: true,
            filterType: "select",
            render: (v) => {
              const key = String(v);
              const meta = PAY_STATUS_META[key] ?? { label: key, tone: "neutral" as StatusTone };
              return <StatusBadge label={meta.label} tone={meta.tone} dot />;
            },
          },
          {
            key: "total_amount",
            label_id: "Total",
            label_en: "Total",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
          {
            key: "paid_amount",
            label_id: "Dibayar",
            label_en: "Paid",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
        ]}
      />
    </div>
  );
}
