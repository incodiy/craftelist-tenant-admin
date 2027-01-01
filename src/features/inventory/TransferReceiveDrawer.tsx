"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  DetailDrawer,
  FeedbackBanner,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import {
  receiveStockTransfer,
  type BasicRefItem,
  type StockTransferDto,
} from "@/lib/f6a-api";
import {
  compareDecimalStringsSafe,
  formatQty,
  type FeedbackState,
} from "./inventory-labels";

interface TransferReceiveDrawerProps {
  transfer: StockTransferDto | null;
  warehouses: BasicRefItem[];
  locations: BasicRefItem[];
  wasteReasons: BasicRefItem[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function TransferReceiveDrawer({
  transfer,
  warehouses,
  locations,
  wasteReasons,
  onClose,
  onSuccess,
}: TransferReceiveDrawerProps) {
  const qc = useQueryClient();
  const [destLocId, setDestLocId] = useState("");
  const [itemQtys, setItemQtys] = useState<Record<string, string>>({});
  const [itemReasons, setItemReasons] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (!transfer) return;
    const qtys: Record<string, string> = {};
    for (const it of transfer.items) qtys[it.id] = it.qty_sent;
    setDestLocId("");
    setItemQtys(qtys);
    setItemReasons({});
    setConfirmOpen(false);
    setFeedback(null);
  }, [transfer]);

  const destWarehouseIds = new Set(
    warehouses
      .filter((w) => !transfer || w.outlet_id === transfer.to_outlet_id)
      .map((w) => w.id),
  );
  const destLocations = locations.filter(
    (loc) => !loc.warehouse_id || destWarehouseIds.has(loc.warehouse_id),
  );

  const receiveMut = useMutation({
    mutationFn: (target: StockTransferDto) =>
      receiveStockTransfer(target.id, {
        dest_storage_location_id: destLocId,
        items: target.items.map((it) => {
          const rec = itemQtys[it.id] ?? it.qty_sent;
          const isShort = compareDecimalStringsSafe(rec, it.qty_sent) < 0;
          return {
            transfer_item_id: it.id,
            qty_received: rec.trim(),
            waste_reason_id: isShort ? itemReasons[it.id] || null : null,
          };
        }),
      }),
    onSuccess: () => {
      setConfirmOpen(false);
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
      onSuccess("Transfer lot berhasil diterima di outlet tujuan.");
      onClose();
    },
    onError: (err) => {
      setConfirmOpen(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menerima transfer stok.",
      });
    },
  });

  function handleValidate(e: FormEvent) {
    e.preventDefault();
    if (!transfer) return;
    setFeedback(null);
    if (!destLocId) {
      setFeedback({ kind: "error", text: "Lokasi simpan tujuan wajib dipilih." });
      return;
    }
    for (const it of transfer.items) {
      const recStr = (itemQtys[it.id] ?? it.qty_sent).trim();
      if (
        !recStr ||
        compareDecimalStringsSafe(recStr, "0") < 0 ||
        compareDecimalStringsSafe(recStr, it.qty_sent) > 0
      ) {
        setFeedback({
          kind: "error",
          text: `Qty diterima untuk ${it.lot_code} harus antara 0 s.d. ${formatQty(it.qty_sent, it.base_unit_code)}.`,
        });
        return;
      }
      if (compareDecimalStringsSafe(recStr, it.qty_sent) < 0 && !itemReasons[it.id]) {
        setFeedback({
          kind: "error",
          text: `Selisih kurang pada ${it.lot_code} wajib memilih alasan susut perjalanan.`,
        });
        return;
      }
    }
    setConfirmOpen(true);
  }

  return (
    <>
      <DetailDrawer
        open={Boolean(transfer)}
        onClose={onClose}
        title={transfer ? `Terima Transfer ${transfer.transfer_code}` : "Terima Transfer"}
        subtitle={
          transfer
            ? `${transfer.from_outlet_name} → ${transfer.to_outlet_name}`
            : undefined
        }
        maxWidthClass="max-w-xl"
        footer={
          <>
            <ActionButton
              type="submit"
              form="transfer-receive-form"
              disabled={receiveMut.isPending}
            >
              Konfirmasi Penerimaan
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={onClose}>
              Batal
            </ActionButton>
          </>
        }
      >
        {transfer ? (
          <form id="transfer-receive-form" onSubmit={handleValidate} className="space-y-4">
            <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
            <CraftSelect
              id="trf-dest-loc-drawer"
              label="Lokasi Simpan Tujuan"
              value={destLocId}
              onChange={setDestLocId}
              placeholder="Pilih lokasi simpan di outlet tujuan..."
              options={destLocations.map((loc) => ({ value: loc.id, label: loc.name }))}
            />

            <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 py-2 text-[11px] text-[var(--text-muted)]">
              Bila kuantitas diterima lebih kecil dari kirim, sistem mencatat penerimaan awal sebesar qty kirim lalu
              melakukan <strong>Write-Off susut perjalanan</strong> otomatis agar saldo mutasi tetap seimbang (0 selisih).
            </p>

            <div className="space-y-2.5">
              {transfer.items.map((it) => {
                const qtyVal = itemQtys[it.id] ?? it.qty_sent;
                const isShort = compareDecimalStringsSafe(qtyVal, it.qty_sent) < 0;
                return (
                  <div
                    key={it.id}
                    className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-[var(--primary)]">{it.lot_code}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {it.item_name} · Dikirim: {formatQty(it.qty_sent, it.base_unit_code)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor={`rec-${it.id}`} className="block text-xs font-semibold text-[var(--text)]">
                        Qty Diterima ({it.base_unit_code})
                      </label>
                      <FormattedNumberInput
                        id={`rec-${it.id}`}
                        value={qtyVal}
                        onValueChange={(val) => setItemQtys((p) => ({ ...p, [it.id]: val }))}
                        allowDecimal
                        className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
                      />
                    </div>
                    {isShort ? (
                      <CraftSelect
                        id={`rec-reason-${it.id}`}
                        label="Alasan Susut Perjalanan (Wajib)"
                        value={itemReasons[it.id] ?? ""}
                        onChange={(val) => setItemReasons((p) => ({ ...p, [it.id]: val }))}
                        placeholder="Pilih alasan waste..."
                        options={wasteReasons.map((r) => ({ value: r.id, label: r.name }))}
                      />
                    ) : (
                      <p className="text-xs text-[var(--success-fg)]">Sesuai jumlah kirim</p>
                    )}
                  </div>
                );
              })}
            </div>
          </form>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Penerimaan Transfer?"
        description={
          transfer
            ? `Lot tujuan akan diterbitkan di ${transfer.to_outlet_name} dengan biaya satuan dan tanggal kedaluwarsa asli lot sumber.`
            : ""
        }
        confirmLabel="Ya, Terima Transfer"
        loading={receiveMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (transfer) receiveMut.mutate(transfer);
        }}
      />
    </>
  );
}
