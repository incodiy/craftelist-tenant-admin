"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatIdr, StatCard, StatusBadge } from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useState, type FormEvent } from "react";
import {
  createStockOpname,
  fetchInventoryRefs,
  getWasteAnalytics,
  listStockOpnames,
  postStockOpname,
  type StockOpnameDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type OpnameRow = StockOpnameDto & Record<string, unknown>;

function monthStartIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function StockOpnamesTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const canPost = activeRole === "OWNER" || activeRole === "ADMIN_OUTLET";

  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState(monthStartIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const [showForm, setShowForm] = useState(false);

  const [outletId, setOutletId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [lotId, setLotId] = useState("");
  const [countedQty, setCountedQty] = useState("");
  const [wasteReasonId, setWasteReasonId] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId),
  });

  const opnamesQuery = useQuery({
    queryKey: ["inventory", "opnames", activeTenantId, page],
    queryFn: () => listStockOpnames({ page, per_page: 20 }),
    enabled: Boolean(activeTenantId),
  });

  const wasteQuery = useQuery({
    queryKey: ["inventory", "waste-analytics", activeTenantId, dateFrom, dateTo],
    queryFn: () => getWasteAnalytics({ date_from: dateFrom, date_to: dateTo }),
    enabled: Boolean(activeTenantId && canPost),
  });

  const createMut = useMutation({
    mutationFn: createStockOpname,
    onSuccess: () => {
      setShowForm(false);
      setCountedQty("");
      setFormErr(null);
      void qc.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (err) => setFormErr(err instanceof Error ? err.message : "Gagal membuat opname."),
  });

  const postMut = useMutation({
    mutationFn: (id: string) => postStockOpname(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["inventory"] });
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!outletId || !warehouseId || !lotId || countedQty === "") {
      setFormErr("Outlet, gudang, lot, dan kuantitas hitung wajib diisi.");
      return;
    }
    setFormErr(null);
    createMut.mutate({
      outlet_id: outletId,
      warehouse_id: warehouseId,
      lines: [
        {
          inventory_lot_id: lotId,
          counted_qty: countedQty.trim(),
          waste_reason_id: wasteReasonId || null,
        },
      ],
    });
  }

  const columns: CraftTableProps<OpnameRow>["columns"] = [
    { key: "opname_code", label_id: "Kode Opname", label_en: "Code", sortable: true },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      render: (val: unknown) => (
        <StatusBadge
          label={String(val)}
          tone={val === "POSTED" ? "success" : "warning"}
          dot
        />
      ),
    },
    {
      key: "lines",
      label_id: "Rincian Lot & Selisih",
      label_en: "Lines",
      render: (_v: unknown, row: OpnameRow) => (
        <div className="space-y-0.5 text-xs">
          {row.lines.map((ln) => (
            <div key={ln.id} className="font-mono tabular-nums">
              {ln.lot_code} ({ln.item_name}): sis {ln.system_qty} → fisik {ln.counted_qty} (Δ {ln.variance_qty})
            </div>
          ))}
        </div>
      ),
    },
    {
      key: "id",
      label_id: "Aksi",
      label_en: "Action",
      render: (_v: unknown, row: OpnameRow) =>
        canPost && row.status === "DRAFT" ? (
          <button
            type="button"
            disabled={postMut.isPending}
            onClick={() => postMut.mutate(row.id)}
            className="rounded-lg bg-[var(--primary)] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
          >
            Posting Penyesuaian
          </button>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">-</span>
        ),
    },
  ];

  const refs = refsQuery.data;
  const filteredWarehouses = (refs?.warehouses ?? []).filter(
    (w) => !outletId || w.outlet_id === outletId,
  );
  const filteredLots = (refs?.lots ?? []).filter(
    (l) => !outletId || l.outlet_id === outletId,
  );
  const rows = (opnamesQuery.data?.data ?? []) as OpnameRow[];
  const waste = wasteQuery.data?.data;

  return (
    <div className="space-y-5">
      {canPost && waste ? (
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold">Analitik Waste &amp; Spoilage (Single-Source)</div>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-transparent px-2 py-1"
              />
              <span>s.d.</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-transparent px-2 py-1"
              />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <StatCard label="Total Waste & Spoilage" value={formatIdr(waste.total_waste_value)} />
            <StatCard label="Write-Off & Susut Opname" value={formatIdr(waste.lot_write_off_value)} />
            <StatCard label="Batch Produksi Gagal" value={formatIdr(waste.batch_failure_value)} />
          </div>
          {waste.by_reason.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              {waste.by_reason.map((br, i) => (
                <span
                  key={`${br.reason_name}-${i}`}
                  className="rounded-full border border-[var(--border)] px-3 py-1 font-mono tabular-nums"
                >
                  {br.reason_name}: {formatIdr(br.total_value)} ({br.incident_count}x)
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">Daftar Sesi Stock Opname</div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white"
        >
          {showForm ? "Tutup Form" : "+ Sesi Opname Baru"}
        </button>
      </div>

      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          {formErr ? (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formErr}
            </div>
          ) : null}
          <div className="grid gap-3 md:grid-cols-5">
            <select
              value={outletId}
              onChange={(e) => {
                setOutletId(e.target.value);
                setWarehouseId("");
                setLotId("");
              }}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Outlet --</option>
              {(refs?.outlets ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Gudang --</option>
              {filteredWarehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <select
              value={lotId}
              onChange={(e) => setLotId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Lot --</option>
              {filteredLots.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.lot_code} (sisa {l.qty_remaining})
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              step="0.0001"
              placeholder="Hitung Fisik"
              value={countedQty}
              onChange={(e) => setCountedQty(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 font-mono text-sm tabular-nums"
            />
            <select
              value={wasteReasonId}
              onChange={(e) => setWasteReasonId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Alasan Waste (jika kurang) --</option>
              {(refs?.wasteReasons ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {createMut.isPending ? "Menyimpan..." : "Simpan Draft Opname"}
          </button>
        </form>
      ) : null}

      {opnamesQuery.isError ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          <div>Gagal memuat sesi opname.</div>
          <button
            type="button"
            onClick={() => void opnamesQuery.refetch()}
            className="mt-2 rounded-lg border border-red-400 px-3 py-1 text-xs font-semibold"
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <CraftTable<OpnameRow>
          tableId="tenant-stock-opnames"
          tier="enterprise"
          language="id"
          data={rows}
          columns={columns}
          isLoading={opnamesQuery.isLoading}
          searchPlaceholder="Cari kode opname..."
          emptyMessage="Belum ada sesi stock opname."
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
          disabled={page * 20 >= (opnamesQuery.data?.meta?.total ?? 0)}
          onClick={() => setPage((p) => p + 1)}
          className="rounded-lg border border-[var(--border)] px-3 py-1 disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
