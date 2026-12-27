"use client";

import dynamic from "next/dynamic";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ArrowLeft,
  CraftSelect,
  ErrorState,
  QrCode,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";

const CraftBarcodeScannerModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftBarcodeScannerModal),
  { ssr: false },
);
import { createStockOpname, fetchInventoryRefs } from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "./inventory-labels";

interface DraftOpnameLine {
  key: string;
  inventory_lot_id: string;
  counted_qty: string;
  waste_reason_id: string;
}

function makeLine(seq: number): DraftOpnameLine {
  return { key: `opn-${seq}`, inventory_lot_id: "", counted_qty: "", waste_reason_id: "" };
}

export function OpnameCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();

  const [outletId, setOutletId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftOpnameLine[]>([makeLine(1)]);
  const [scannerOpen, setScannerOpen] = useState(false);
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
  const filteredWarehouses = (refs?.warehouses ?? []).filter(
    (w) => !outletId || w.outlet_id === outletId,
  );
  const filteredLots = (refs?.lots ?? []).filter(
    (l) => !outletId || l.outlet_id === outletId,
  );
  const lotMap = new Map(filteredLots.map((l) => [l.id, l]));

  const createMut = useMutation({
    mutationFn: () =>
      createStockOpname({
        outlet_id: outletId,
        warehouse_id: warehouseId,
        lines: lines.map((l) => ({
          inventory_lot_id: l.inventory_lot_id,
          counted_qty: l.counted_qty.trim(),
          waste_reason_id: l.waste_reason_id || null,
        })),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      router.push("/inventory?tab=opnames");
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membuat draft sesi opname.",
      });
    },
  });

  function updateLine(key: string, patch: Partial<DraftOpnameLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function lineVariance(line: DraftOpnameLine): number | null {
    const lot = lotMap.get(line.inventory_lot_id);
    if (!lot || line.counted_qty.trim() === "") return null;
    const counted = Number(line.counted_qty);
    const sys = Number(lot.qty_remaining);
    if (Number.isNaN(counted) || Number.isNaN(sys)) return null;
    return counted - sys;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!outletId || !warehouseId) {
      setFeedback({ kind: "error", text: "Outlet dan gudang wajib dipilih." });
      return;
    }
    for (const [idx, l] of lines.entries()) {
      if (!l.inventory_lot_id || l.counted_qty.trim() === "") {
        setFeedback({ kind: "error", text: `Baris ${idx + 1}: lot dan kuantitas fisik wajib diisi.` });
        return;
      }
      const v = lineVariance(l);
      if (v !== null && v < 0 && !l.waste_reason_id) {
        setFeedback({
          kind: "error",
          text: `Baris ${idx + 1}: selisih kurang wajib memilih alasan waste.`,
        });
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
          untuk membuat sesi stock opname.
        </p>
      </SurfaceCard>
    );
  }

  const shortageCount = lines.filter((l) => {
    const v = lineVariance(l);
    return v !== null && v < 0;
  }).length;
  const surplusCount = lines.filter((l) => {
    const v = lineVariance(l);
    return v !== null && v > 0;
  }).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <Link
          href="/inventory?tab=opnames"
          className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Stock Opname
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">Buat Sesi Stock Opname Baru</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Simpan hitungan fisik sebagai draf sebelum penyesuaian lot diposting oleh Owner atau Admin Outlet.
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
            <h2 className="text-base font-bold text-[var(--text)]">Lokasi Sesi Opname</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <CraftSelect
                id="opn-outlet"
                label="Outlet"
                value={outletId}
                onChange={(v) => {
                  setOutletId(v);
                  setWarehouseId("");
                  setLines([makeLine(1)]);
                  setLineSeq(2);
                }}
                placeholder="Pilih outlet..."
                options={(refs?.outlets ?? []).map((o) => ({ value: o.id, label: o.name }))}
              />
              <CraftSelect
                id="opn-warehouse"
                label="Gudang"
                value={warehouseId}
                onChange={setWarehouseId}
                placeholder="Pilih gudang..."
                options={filteredWarehouses.map((w) => ({ value: w.id, label: w.name }))}
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--text)]">Daftar Hitung Fisik per Lot</h2>
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => setScannerOpen(true)}
                  className="min-h-9 gap-1.5 text-xs"
                >
                  <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  Scan Lot
                </ActionButton>
                <ActionButton
                  type="button"
                variant="secondary"
                onClick={() => {
                  setLines((prev) => [...prev, makeLine(lineSeq)]);
                  setLineSeq((s) => s + 1);
                }}
              >
                + Tambah Baris Lot
              </ActionButton>
              </div>
            </div>

            <div className="space-y-4">
              {lines.map((line, idx) => {
                const v = lineVariance(line);
                const needsReason = v !== null && v < 0;
                return (
                  <div
                    key={line.key}
                    className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                          Lot #{idx + 1}
                        </span>
                        {v !== null ? (
                          <StatusBadge
                            label={v === 0 ? "Sesuai" : v < 0 ? `Susut ${v.toFixed(4)}` : `Lebih +${v.toFixed(4)}`}
                            tone={v === 0 ? "success" : v < 0 ? "danger" : "info"}
                          />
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
                    <div className="grid gap-3 md:grid-cols-3">
                      <CraftSelect
                        id={`${line.key}-lot`}
                        label="Lot Persediaan"
                        value={line.inventory_lot_id}
                        onChange={(val) => updateLine(line.key, { inventory_lot_id: val })}
                        placeholder="Pilih lot..."
                        options={filteredLots.map((l) => ({
                          value: l.id,
                          label: `${l.lot_code} (sisa ${l.qty_remaining})`,
                        }))}
                      />
                      <div className="space-y-1.5">
                        <label htmlFor={`${line.key}-qty`} className="block text-xs font-semibold text-[var(--text)]">
                          Kuantitas Hitung Fisik
                        </label>
                        <input
                          id={`${line.key}-qty`}
                          type="number"
                          min="0"
                          step="0.0001"
                          value={line.counted_qty}
                          onChange={(e) => updateLine(line.key, { counted_qty: e.target.value })}
                          required
                          className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                        />
                      </div>
                      <CraftSelect
                        id={`${line.key}-reason`}
                        label={needsReason ? "Alasan Waste (Wajib)" : "Alasan Waste (Opsional)"}
                        value={line.waste_reason_id}
                        onChange={(val) => updateLine(line.key, { waste_reason_id: val })}
                        placeholder={needsReason ? "Wajib pilih alasan..." : "Tidak diperlukan"}
                        options={(refs?.wasteReasons ?? []).map((r) => ({ value: r.id, label: r.name }))}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <SurfaceCard className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text)]">Ringkasan Sesi Opname</h2>
            <div className="space-y-2 border-y border-[var(--border)] py-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Jumlah Baris Lot</span>
                <span className="font-mono font-semibold tabular-nums">{lines.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Lot Selisih Kurang</span>
                <span className="font-mono font-semibold text-[var(--danger-fg)] tabular-nums">{shortageCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Lot Selisih Lebih</span>
                <span className="font-mono font-semibold tabular-nums">{surplusCount}</span>
              </div>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Selisih kurang akan otomatis dicatat ke analitik waste saat sesi diposting.
            </p>
            <div className="flex flex-col gap-2">
              <ActionButton type="submit" disabled={createMut.isPending} className="w-full justify-center">
                {createMut.isPending ? "Menyimpan..." : "Simpan Draf Opname"}
              </ActionButton>
              <Link
                href="/inventory?tab=opnames"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
              >
                Batal
              </Link>
            </div>
          </SurfaceCard>
        </aside>
      </div>

      <CraftBarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        title="Scan Barcode / Kode Lot Opname"
        onScan={(code) => {
          const needle = code.trim().toUpperCase();
          const matched =
            filteredLots.find((l) => l.lot_code.toUpperCase() === needle) ??
            filteredLots.find((l) => l.lot_code.toUpperCase().includes(needle));
          if (!matched) {
            setFeedback({
              kind: "error",
              text: `Lot "${code}" tidak ditemukan pada outlet terpilih.`,
            });
            return;
          }
          setFeedback({ kind: "success", text: `Lot ${matched.lot_code} berhasil dipindai.` });
          setLines((prev) => {
            if (prev.some((l) => l.inventory_lot_id === matched.id)) return prev;
            const emptyIdx = prev.findIndex((l) => !l.inventory_lot_id);
            if (emptyIdx >= 0) {
              return prev.map((l, idx) =>
                idx === emptyIdx ? { ...l, inventory_lot_id: matched.id } : l,
              );
            }
            const nextKey = lineSeq;
            setLineSeq((s) => s + 1);
            return [...prev, { ...makeLine(nextKey), inventory_lot_id: matched.id }];
          });
        }}
      />
    </form>
  );
}
