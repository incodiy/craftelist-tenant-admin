"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { StatusBadge } from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { useState, type FormEvent } from "react";
import {
  createStockTransfer,
  fetchInventoryRefs,
  listStockTransfers,
  receiveStockTransfer,
  shipStockTransfer,
  type StockTransferDto,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type TransferRow = StockTransferDto & Record<string, unknown>;

export function StockTransfersTab() {
  const qc = useQueryClient();
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const canCreate = activeRole === "OWNER" || activeRole === "ADMIN_OUTLET";

  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [fromOutletId, setFromOutletId] = useState("");
  const [toOutletId, setToOutletId] = useState("");
  const [sourceLotId, setSourceLotId] = useState("");
  const [qtySent, setQtySent] = useState("");
  const [receiveTarget, setReceiveTarget] = useState<StockTransferDto | null>(null);
  const [destLocId, setDestLocId] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: Boolean(activeTenantId),
  });

  const transfersQuery = useQuery({
    queryKey: ["inventory", "transfers", activeTenantId, page],
    queryFn: () => listStockTransfers({ page, per_page: 20 }),
    enabled: Boolean(activeTenantId),
  });

  const createMut = useMutation({
    mutationFn: createStockTransfer,
    onSuccess: () => {
      setShowForm(false);
      setQtySent("");
      setFormErr(null);
      void qc.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (err) => setFormErr(err instanceof Error ? err.message : "Gagal membuat transfer."),
  });

  const shipMut = useMutation({
    mutationFn: (id: string) => shipStockTransfer(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["inventory"] }),
  });

  const receiveMut = useMutation({
    mutationFn: (p: { id: string; locId: string }) =>
      receiveStockTransfer(p.id, { dest_storage_location_id: p.locId }),
    onSuccess: () => {
      setReceiveTarget(null);
      setDestLocId("");
      void qc.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (err) => setFormErr(err instanceof Error ? err.message : "Gagal menerima transfer."),
  });

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!fromOutletId || !toOutletId || !sourceLotId || !qtySent) {
      setFormErr("Outlet asal, outlet tujuan, lot sumber, dan kuantitas kirim wajib diisi.");
      return;
    }
    setFormErr(null);
    createMut.mutate({
      from_outlet_id: fromOutletId,
      to_outlet_id: toOutletId,
      items: [{ source_lot_id: sourceLotId, qty_sent: qtySent.trim() }],
    });
  }

  const refs = refsQuery.data;
  const outletMap = new Map((refs?.outlets ?? []).map((o) => [o.id, o.name]));
  const sourceLots = (refs?.lots ?? []).filter(
    (l) => (!fromOutletId || l.outlet_id === fromOutletId) && Number(l.qty_remaining) > 0,
  );

  const columns: CraftTableProps<TransferRow>["columns"] = [
    { key: "transfer_code", label_id: "Kode Transfer", label_en: "Code", sortable: true },
    {
      key: "from_outlet_id",
      label_id: "Rute Outlet",
      label_en: "Route",
      render: (_v: unknown, row: TransferRow) => (
        <span className="text-xs font-medium">
          {outletMap.get(row.from_outlet_id) ?? row.from_outlet_id.slice(0, 8)} →{" "}
          {outletMap.get(row.to_outlet_id) ?? row.to_outlet_id.slice(0, 8)}
        </span>
      ),
    },
    {
      key: "status",
      label_id: "Status",
      label_en: "Status",
      render: (val: unknown) => (
        <StatusBadge
          label={String(val)}
          tone={val === "RECEIVED" ? "success" : val === "IN_TRANSIT" ? "info" : "warning"}
          dot
        />
      ),
    },
    {
      key: "items",
      label_id: "Lot FEFO",
      label_en: "Items",
      render: (_v: unknown, row: TransferRow) => (
        <div className="space-y-0.5 text-xs font-mono tabular-nums">
          {row.items.map((it) => (
            <div key={it.id}>
              {it.lot_code} ({it.item_name}): kirim {it.qty_sent}
              {it.qty_received ? ` / terima ${it.qty_received}` : ""}
              {it.expiry_date ? ` [exp ${it.expiry_date}]` : ""}
            </div>
          ))}
        </div>
      ),
    },
    {
      key: "id",
      label_id: "Aksi",
      label_en: "Action",
      render: (_v: unknown, row: TransferRow) => {
        if (row.status === "DRAFT") {
          return (
            <button
              type="button"
              disabled={shipMut.isPending}
              onClick={() => shipMut.mutate(row.id)}
              className="rounded-lg bg-[var(--primary)] px-3 py-1 text-xs font-semibold text-white"
            >
              Kirim (Ship)
            </button>
          );
        }
        if (row.status === "IN_TRANSIT") {
          return (
            <button
              type="button"
              onClick={() => setReceiveTarget(row)}
              className="rounded-lg border border-[var(--primary)] px-3 py-1 text-xs font-semibold text-[var(--primary)]"
            >
              Terima (Receive)
            </button>
          );
        }
        return <span className="text-xs text-[var(--text-muted)]">Selesai</span>;
      },
    },
  ];

  const rows = (transfersQuery.data?.data ?? []) as TransferRow[];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">Mutasi Lot FEFO Antar-Outlet (Pewarisan Expiry &amp; Unit Cost)</div>
        {canCreate ? (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white"
          >
            {showForm ? "Tutup Form" : "+ Transfer Lot Baru"}
          </button>
        ) : null}
      </div>

      {formErr ? (
        <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
          {formErr}
        </div>
      ) : null}

      {showForm ? (
        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="grid gap-3 md:grid-cols-4">
            <select
              value={fromOutletId}
              onChange={(e) => {
                setFromOutletId(e.target.value);
                setSourceLotId("");
              }}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Outlet Asal --</option>
              {(refs?.outlets ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <select
              value={toOutletId}
              onChange={(e) => setToOutletId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Outlet Tujuan --</option>
              {(refs?.outlets ?? [])
                .filter((o) => o.id !== fromOutletId)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
            </select>
            <select
              value={sourceLotId}
              onChange={(e) => setSourceLotId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Lot Sumber --</option>
              {sourceLots.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.lot_code} (sisa {l.qty_remaining})
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0.0001"
              step="0.0001"
              placeholder="Kuantitas Kirim"
              value={qtySent}
              onChange={(e) => setQtySent(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 font-mono text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {createMut.isPending ? "Menyimpan..." : "Buat Draft Transfer"}
          </button>
        </form>
      ) : null}

      {receiveTarget ? (
        <div className="space-y-3 rounded-xl border border-[var(--primary)] bg-[var(--surface)] p-4">
          <div className="text-sm font-semibold">
            Terima Transfer {receiveTarget.transfer_code} di Outlet Tujuan
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={destLocId}
              onChange={(e) => setDestLocId(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Lokasi Simpan Tujuan --</option>
              {(refs?.locations ?? []).map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!destLocId || receiveMut.isPending}
              onClick={() => receiveMut.mutate({ id: receiveTarget.id, locId: destLocId })}
              className="rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Konfirmasi Terima Penuh
            </button>
            <button
              type="button"
              onClick={() => setReceiveTarget(null)}
              className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs"
            >
              Batal
            </button>
          </div>
        </div>
      ) : null}

      {transfersQuery.isError ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          <div>Gagal memuat mutasi transfer.</div>
          <button
            type="button"
            onClick={() => void transfersQuery.refetch()}
            className="mt-2 rounded-lg border border-red-400 px-3 py-1 text-xs font-semibold"
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <CraftTable<TransferRow>
          tableId="tenant-stock-transfers"
          tier="enterprise"
          language="id"
          data={rows}
          columns={columns}
          isLoading={transfersQuery.isLoading}
          searchPlaceholder="Cari kode transfer..."
          emptyMessage="Belum ada mutasi transfer antar-outlet."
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
          disabled={page * 20 >= (transfersQuery.data?.meta?.total ?? 0)}
          onClick={() => setPage((p) => p + 1)}
          className="rounded-lg border border-[var(--border)] px-3 py-1 disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
