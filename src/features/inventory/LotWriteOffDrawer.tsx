"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  FeedbackBanner,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import type { MasterRefItem } from "@/lib/f3-api";
import {
  writeOffInventoryLot,
  type InventoryLotDto,
  type WriteOffSourceContext,
} from "@/lib/f4-api";
import {
  compareDecimalStringsSafe,
  formatQty,
  getExpiryState,
  WRITEOFF_OPTIONS,
  type FeedbackState,
} from "./inventory-labels";

interface LotWriteOffDrawerProps {
  auth: TenantAuthOptions;
  lot: InventoryLotDto | null;
  todayIso: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function LotWriteOffDrawer({
  auth,
  lot,
  todayIso,
  onClose,
  onSuccess,
}: LotWriteOffDrawerProps) {
  const qc = useQueryClient();
  const [qty, setQty] = useState("");
  const [reasonId, setReasonId] = useState("");
  const [ctx, setCtx] = useState<WriteOffSourceContext>("SPOILAGE");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const reasonsQ = useQuery({
    queryKey: ["tenant", "masters", "waste-reasons", auth.tenantId],
    queryFn: () =>
      tenantRequest<MasterRefItem[]>(
        "/masters/waste-reasons?page=1&per_page=100",
        { method: "GET" },
        auth,
      ),
    enabled: Boolean(auth.token && auth.tenantId && lot),
  });

  useEffect(() => {
    if (!lot) return;
    setQty(lot.qty_remaining);
    setReasonId("");
    setNotes("");
    setFeedback(null);
    setConfirmOpen(false);
    setCtx(getExpiryState(lot.expiry_date, todayIso).kind === "expired" ? "EXPIRED" : "SPOILAGE");
  }, [lot, todayIso]);

  const woMut = useMutation({
    mutationFn: () =>
      writeOffInventoryLot(auth, {
        inventory_lot_id: lot!.id,
        waste_reason_id: reasonId,
        qty_written_off: qty.trim(),
        source_context: ctx,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setConfirmOpen(false);
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "lot-detail"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      onSuccess("Penghapusan stok (write-off) berhasil dicatat.");
      onClose();
    },
    onError: (err) => {
      setConfirmOpen(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mencatat write-off lot.",
      });
    },
  });

  function handleValidate(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!lot) return;
    if (!reasonId) {
      setFeedback({ kind: "error", text: "Alasan waste wajib dipilih sebelum write-off." });
      return;
    }
    if (!qty.trim() || compareDecimalStringsSafe(qty, "0") <= 0) {
      setFeedback({ kind: "error", text: "Jumlah write-off harus lebih besar dari 0." });
      return;
    }
    if (compareDecimalStringsSafe(qty, lot.qty_remaining) > 0) {
      setFeedback({
        kind: "error",
        text: `Jumlah write-off tidak boleh melebihi sisa stok (${formatQty(lot.qty_remaining, lot.base_unit_code)}).`,
      });
      return;
    }
    setConfirmOpen(true);
  }

  return (
    <>
      <DetailDrawer
        open={Boolean(lot)}
        onClose={onClose}
        title={lot ? `Write-Off Lot ${lot.lot_code}` : "Write-Off Lot"}
        subtitle={
          lot
            ? `${lot.item_name} — sisa ${formatQty(lot.qty_remaining, lot.base_unit_code)}`
            : undefined
        }
        maxWidthClass="max-w-lg"
        footer={
          <>
            <ActionButton
              type="submit"
              form="lot-write-off-form"
              variant="danger"
              disabled={woMut.isPending}
            >
              Lanjutkan Write-Off
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={onClose}>
              Batal
            </ActionButton>
          </>
        }
      >
        {lot ? (
          <form id="lot-write-off-form" onSubmit={handleValidate} className="space-y-4">
            <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
            {reasonsQ.isError ? (
              <ErrorState
                message={reasonsQ.error.message}
                onRetry={() => void reasonsQ.refetch()}
              />
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="wo-qty-drawer" className="block text-xs font-semibold text-[var(--text)]">
                Jumlah Write-Off ({lot.base_unit_code}, maks {formatQty(lot.qty_remaining)})
              </label>
              <FormattedNumberInput
                id="wo-qty-drawer"
                value={qty}
                onValueChange={setQty}
                allowDecimal
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </div>

            <CraftSelect
              id="wo-reason-drawer"
              label="Alasan Waste"
              value={reasonId}
              onChange={setReasonId}
              placeholder="Pilih alasan waste aktif..."
              loading={reasonsQ.isLoading}
              options={(reasonsQ.data?.data ?? []).map((r) => ({ value: r.id, label: r.name }))}
            />

            <CraftSelect
              id="wo-ctx-drawer"
              label="Kategori"
              value={ctx}
              onChange={(v) => setCtx(v as WriteOffSourceContext)}
              options={WRITEOFF_OPTIONS}
            />

            <div className="space-y-1.5">
              <label htmlFor="wo-notes-drawer" className="block text-xs font-semibold text-[var(--text)]">
                Catatan (opsional)
              </label>
              <textarea
                id="wo-notes-drawer"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mis. Kemasan bocor saat penyimpanan chiller"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
              />
            </div>
          </form>
        ) : null}
      </DetailDrawer>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Write-Off Lot?"
        description={
          lot
            ? `Sebanyak ${formatQty(qty, lot.base_unit_code)} dari lot ${lot.lot_code} akan dihapus permanen dari stok aktif dan dicatat ke analitik waste.`
            : ""
        }
        confirmLabel="Ya, Hapus Stok"
        loading={woMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => woMut.mutate()}
      />
    </>
  );
}
