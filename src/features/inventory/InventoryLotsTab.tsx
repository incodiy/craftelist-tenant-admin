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
import type { MasterRefItem } from "@/lib/f3-api";
import {
  listInventoryLots,
  writeOffInventoryLot,
  type InventoryLotDto,
  type WriteOffSourceContext,
} from "@/lib/f4-api";

type LotRow = InventoryLotDto & Record<string, unknown>;

const SOURCE_LABELS: Record<string, { label: string; tone: StatusTone }> = {
  PURCHASE: { label: "Pembelian", tone: "info" },
  PRODUCTION: { label: "Produksi", tone: "success" },
  TRANSFER_IN: { label: "Transfer Masuk", tone: "info" },
  OPNAME_ADJUST: { label: "Opname", tone: "warning" },
};

const WRITEOFF_OPTIONS = [
  { value: "SPOILAGE", label: "Basi / Rusak Penyimpanan" },
  { value: "EXPIRED", label: "Kedaluwarsa" },
  { value: "DAMAGED_RETURN", label: "Retur Rusak" },
  { value: "MANUAL", label: "Penyesuaian Manual" },
];

export function InventoryLotsTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [outletFilter, setOutletFilter] = useState("");
  const [expDays, setExpDays] = useState("");
  const [woTarget, setWoTarget] = useState<InventoryLotDto | null>(null);
  const [woQty, setWoQty] = useState("");
  const [woReasonId, setWoReasonId] = useState("");
  const [woCtx, setWoCtx] = useState<WriteOffSourceContext>("SPOILAGE");
  const [woNotes, setWoNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const lotsQ = useQuery({
    queryKey: ["tenant", "inventory-lots", auth.tenantId, outletFilter, expDays],
    queryFn: () =>
      listInventoryLots(auth, {
        outletId: outletFilter || undefined,
        expiringWithinDays: expDays ? Number(expDays) : undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const reasonsQ = useQuery({
    queryKey: ["tenant", "masters", "waste-reasons", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/waste-reasons?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const woMut = useMutation({
    mutationFn: () =>
      writeOffInventoryLot(auth, {
        inventory_lot_id: woTarget!.id,
        waste_reason_id: woReasonId || reasonsQ.data?.data[0]?.id || "",
        qty_written_off: woQty.trim(),
        source_context: woCtx,
        notes: woNotes.trim() || null,
      }),
    onSuccess: () => {
      setWoTarget(null);
      setWoQty("");
      setWoNotes("");
      setMsg("Penghapusan stok (write-off) berhasil dicatat.");
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal mencatat write-off."),
  });

  const lots = lotsQ.data?.data ?? [];
  const totalValue = lots.reduce((sum, l) => sum + Number(l.remaining_value ?? 0), 0);
  const conflictCount = lots.filter((l) => l.has_negative_conflict).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Lot Aktif" value={lots.length} tone="neutral" loading={lotsQ.isLoading} />
        <StatCard
          label="Total Nilai Stok"
          value={`Rp ${Math.round(totalValue).toLocaleString("id-ID")}`}
          tone="primary"
          loading={lotsQ.isLoading}
        />
        <StatCard
          label="Lot Konflik / Perlu Cek"
          value={conflictCount}
          tone={conflictCount > 0 ? "danger" : "success"}
          pulse={conflictCount > 0}
          loading={lotsQ.isLoading}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <CraftSelect
          id="lot-outlet-filter"
          label="Filter Outlet"
          value={outletFilter}
          onChange={setOutletFilter}
          className="w-56"
          options={[
            { value: "", label: "Semua Outlet" },
            ...(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name })),
          ]}
        />
        <div className="space-y-1.5">
          <label htmlFor="lot-exp-days" className="block text-xs font-semibold text-[var(--text)]">Kedaluwarsa ≤ N Hari</label>
          <input
            id="lot-exp-days"
            value={expDays}
            onChange={(e) => setExpDays(e.target.value)}
            type="number"
            min={0}
            placeholder="Mis. 7"
            className="min-h-10 w-36 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
          />
        </div>
      </div>

      {woTarget ? (
        <SurfaceCard className="space-y-3 border-[var(--danger)]/35">
          <h3 className="text-sm font-bold text-[var(--text)]">Write-Off Lot: {woTarget.lot_code} ({woTarget.item_name})</h3>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setMsg(null);
              woMut.mutate();
            }}
            className="grid gap-3 md:grid-cols-4 md:items-end"
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Jumlah (maks {woTarget.qty_remaining})</label>
              <input value={woQty} onChange={(e) => setWoQty(e.target.value)} required className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs" />
            </div>
            <CraftSelect
              id="wo-reason"
              label="Alasan"
              value={woReasonId || reasonsQ.data?.data[0]?.id || ""}
              onChange={setWoReasonId}
              options={(reasonsQ.data?.data ?? []).map((r) => ({ value: r.id, label: r.name }))}
            />
            <CraftSelect
              id="wo-ctx"
              label="Kategori"
              value={woCtx}
              onChange={(v) => setWoCtx(v as WriteOffSourceContext)}
              options={WRITEOFF_OPTIONS}
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text)]">Catatan</label>
              <input value={woNotes} onChange={(e) => setWoNotes(e.target.value)} placeholder="Opsional" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs" />
            </div>
            <div className="flex gap-2 md:col-span-4">
              <ActionButton type="submit" variant="danger" disabled={woMut.isPending}>Konfirmasi Write-Off</ActionButton>
              <ActionButton type="button" variant="secondary" onClick={() => setWoTarget(null)}>Batal</ActionButton>
            </div>
          </form>
        </SurfaceCard>
      ) : null}
      {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}

      {lotsQ.isError ? <ErrorState message={lotsQ.error.message} onRetry={() => void lotsQ.refetch()} /> : null}

      <CraftTable<LotRow>
        tableId="tenant-inventory-lots"
        tier="enterprise"
        language="id"
        data={lots as LotRow[]}
        isLoading={lotsQ.isLoading}
        searchPlaceholder="Cari kode lot, SKU, atau nama bahan..."
        emptyMessage="Belum ada lot persediaan."
        enableExport
        exportFilename="craftelist-inventory-lots"
        enableColumnToggle
        onRefresh={() => void lotsQ.refetch()}
        columns={[
          {
            key: "lot_code",
            label_id: "Kode Lot",
            label_en: "Lot Code",
            sortable: true,
            render: (_v, row) => (
              <div>
                <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.lot_code}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{row.item_sku} · {row.item_name}</p>
              </div>
            ),
          },
          {
            key: "source_type",
            label_id: "Sumber",
            label_en: "Source",
            sortable: true,
            filterType: "select",
            render: (_v, row) => {
              const meta = SOURCE_LABELS[row.source_type] ?? { label: row.source_type, tone: "info" as StatusTone };
              return <StatusBadge label={row.has_negative_conflict ? "Konflik Stok" : meta.label} tone={row.has_negative_conflict ? "danger" : meta.tone} dot />;
            },
          },
          {
            key: "qty_remaining",
            label_id: "Sisa Qty",
            label_en: "Remaining",
            align: "right",
            sortable: true,
            render: (v) => <span className="font-mono text-xs font-semibold tabular-nums">{String(v ?? "0")}</span>,
          },
          {
            key: "remaining_value",
            label_id: "Nilai Sisa",
            label_en: "Value",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
          {
            key: "expiry_date",
            label_id: "Kedaluwarsa",
            label_en: "Expiry",
            sortable: true,
            render: (v) => <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">{v ? String(v) : "—"}</span>,
          },
        ]}
        actions={(row) =>
          Number(row.qty_remaining) > 0 ? (
            <button
              type="button"
              onClick={() => {
                setWoTarget(row);
                setWoQty(row.qty_remaining);
              }}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text)] transition hover:border-[var(--danger)]/40 hover:bg-[var(--danger-bg)] hover:text-[var(--danger-fg)]"
            >
              Write-Off
            </button>
          ) : null
        }
      />
    </div>
  );
}
