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
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { createStockTransfer, fetchInventoryRefs } from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getExpiryState, type FeedbackState } from "./inventory-labels";

interface DraftTransferLine {
  key: string;
  source_lot_id: string;
  qty_sent: string;
}

function makeLine(seq: number): DraftTransferLine {
  return { key: `trf-${seq}`, source_lot_id: "", qty_sent: "" };
}

export function TransferCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();

  const [fromOutletId, setFromOutletId] = useState("");
  const [toOutletId, setToOutletId] = useState("");
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftTransferLine[]>([makeLine(1)]);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const ready = Boolean(accessToken && activeTenantId);
  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: ready,
  });

  const refs = refsQuery.data;
  const eligibleLots = (refs?.lots ?? []).filter((l) => {
    if (fromOutletId && l.outlet_id !== fromOutletId) return false;
    if (Number(l.qty_remaining) <= 0) return false;
    return getExpiryState(l.expiry_date).kind !== "expired";
  });
  const lotMap = new Map(eligibleLots.map((l) => [l.id, l]));

  const createMut = useMutation({
    mutationFn: () =>
      createStockTransfer({
        from_outlet_id: fromOutletId,
        to_outlet_id: toOutletId,
        items: lines.map((l) => ({
          source_lot_id: l.source_lot_id,
          qty_sent: l.qty_sent.trim(),
        })),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      router.push("/inventory?tab=transfers");
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membuat draf transfer.",
      });
    },
  });

  function updateLine(key: string, patch: Partial<DraftTransferLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!fromOutletId || !toOutletId || fromOutletId === toOutletId) {
      setFeedback({ kind: "error", text: "Outlet asal dan tujuan wajib dipilih dan tidak boleh sama." });
      return;
    }
    for (const [idx, l] of lines.entries()) {
      if (!l.source_lot_id || !l.qty_sent.trim() || Number(l.qty_sent) <= 0) {
        setFeedback({ kind: "error", text: `Baris ${idx + 1}: lot sumber dan kuantitas kirim valid wajib diisi.` });
        return;
      }
      const lot = lotMap.get(l.source_lot_id);
      if (lot && Number(l.qty_sent) > Number(lot.qty_remaining)) {
        setFeedback({ kind: "error", text: `Baris ${idx + 1}: kuantitas kirim melebihi sisa stok lot.` });
        return;
      }
    }
    createMut.mutate();
  }

  if (!ready) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] underline">
            masuk terlebih dahulu
          </Link>{" "}
          untuk membuat transfer stok antar-outlet.
        </p>
      </SurfaceCard>
    );
  }

  const fromName = refs?.outlets.find((o) => o.id === fromOutletId)?.name ?? "-";
  const toName = refs?.outlets.find((o) => o.id === toOutletId)?.name ?? "-";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <Link
          href="/inventory?tab=transfers"
          className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Transfer Antar-Outlet
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">Buat Transfer Lot Antar-Outlet</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Lot kedaluwarsa otomatis disaring agar tidak berpindah cabang; biaya satuan &amp; tanggal kedaluwarsa diwariskan utuh.
        </p>
      </div>

      {refsQuery.isError ? (
        <ErrorState
          message={refsQuery.error.message}
          onRetry={() => void refsQuery.refetch()}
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
            <h2 className="text-base font-bold text-[var(--text)]">Rute Pengiriman</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <CraftSelect
                id="trf-from"
                label="Outlet Asal"
                value={fromOutletId}
                onChange={(v) => {
                  setFromOutletId(v);
                  if (v === toOutletId) setToOutletId("");
                  setLines([makeLine(1)]);
                  setLineSeq(2);
                }}
                placeholder="Pilih outlet asal..."
                options={(refs?.outlets ?? []).map((o) => ({ value: o.id, label: o.name }))}
              />
              <CraftSelect
                id="trf-to"
                label="Outlet Tujuan"
                value={toOutletId}
                onChange={setToOutletId}
                placeholder="Pilih outlet tujuan..."
                options={(refs?.outlets ?? [])
                  .filter((o) => o.id !== fromOutletId)
                  .map((o) => ({ value: o.id, label: o.name }))}
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--text)]">Lot Sumber (Non-Kedaluwarsa)</h2>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => {
                  setLines((prev) => [...prev, makeLine(lineSeq)]);
                  setLineSeq((s) => s + 1);
                }}
              >
                + Tambah Lot
              </ActionButton>
            </div>
            <div className="space-y-4">
              {lines.map((line, idx) => {
                const selectedLot = lotMap.get(line.source_lot_id);
                const expState = selectedLot ? getExpiryState(selectedLot.expiry_date) : null;
                return (
                  <div
                    key={line.key}
                    className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                          Baris Lot #{idx + 1}
                        </span>
                        {expState && expState.kind === "soon" ? (
                          <StatusBadge label={`Kedaluwarsa ${expState.label}`} tone="warning" />
                        ) : null}
                      </div>
                      {lines.length > 1 ? (
                        <button
                          type="button"
                          aria-label={`Hapus baris ${idx + 1}`}
                          onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <CraftSelect
                        id={`${line.key}-lot`}
                        label="Lot Sumber"
                        value={line.source_lot_id}
                        onChange={(val) => updateLine(line.key, { source_lot_id: val })}
                        placeholder="Pilih lot layak kirim..."
                        options={eligibleLots.map((l) => ({
                          value: l.id,
                          label: `${l.lot_code} (sisa ${l.qty_remaining})`,
                        }))}
                      />
                      <div className="space-y-1.5">
                        <label htmlFor={`${line.key}-qty`} className="block text-xs font-semibold text-[var(--text)]">
                          Kuantitas Kirim
                        </label>
                        <input
                          id={`${line.key}-qty`}
                          type="number"
                          min="0.0001"
                          step="0.0001"
                          value={line.qty_sent}
                          onChange={(e) => updateLine(line.key, { qty_sent: e.target.value })}
                          required
                          className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <SurfaceCard className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text)]">Ringkasan Transfer</h2>
            <div className="space-y-2 border-y border-[var(--border)] py-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Asal</span>
                <span className="truncate font-semibold">{fromName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Tujuan</span>
                <span className="truncate font-semibold">{toName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Jumlah Baris Lot</span>
                <span className="font-mono font-semibold tabular-nums">{lines.length}</span>
              </div>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Transfer dibuat berstatus Draf. Stok outlet asal baru terpotong saat tombol Kirim dijalankan.
            </p>
            <div className="flex flex-col gap-2">
              <ActionButton type="submit" disabled={createMut.isPending} className="w-full justify-center">
                {createMut.isPending ? "Menyimpan..." : "Buat Draf Transfer"}
              </ActionButton>
              <Link
                href="/inventory?tab=transfers"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
              >
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </div>
    </form>
  );
}
