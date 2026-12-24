"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  createCapexAsset,
  deleteCapexAsset,
  listCapexAssets,
  type CapexAsset,
} from "@/lib/f6b-api";
import { makeIdemKey } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type CapexRow = CapexAsset & Record<string, unknown>;

export function CapexTab() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId } = useTenantContextStore();
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [name, setName] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [acquisitionCost, setAcquisitionCost] = useState("");
  const [targetMonths, setTargetMonths] = useState("12");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["finance", "capex", activeTenantId],
    queryFn: () => listCapexAssets(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const createMut = useMutation({
    mutationFn: () =>
      createCapexAsset(
        auth,
        {
          name: name.trim(),
          purchase_date: purchaseDate,
          acquisition_cost: acquisitionCost.trim(),
          target_payback_months: targetMonths ? Number(targetMonths) : null,
          notes: notes.trim() || undefined,
          record_cash_out: true,
        },
        makeIdemKey("capex"),
      ),
    onSuccess: () => {
      setName("");
      setAcquisitionCost("");
      setNotes("");
      setMsg("Aset CapEx dicatat (+ entri kas CAPEX_OUT terpisah dari beban P&L).");
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["cash-ledger"] });
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Gagal mencatat aset CapEx."),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteCapexAsset(auth, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
    },
  });

  if (query.isLoading) return <SkeletonBlock className="h-48 w-full" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  const items = query.data?.data ?? [];
  const totalCost = items.reduce((acc, a) => acc + Number(a.acquisition_cost), 0);
  const totalRemaining = items.reduce((acc, a) => acc + Number(a.remaining_to_payback), 0);

  const columns: CraftTableProps<CapexRow>["columns"] = [
    { key: "name", label_id: "Nama Aset / Mesin", label_en: "Asset Name" },
    { key: "purchase_date", label_id: "Tgl Beli", label_en: "Purchase Date" },
    {
      key: "acquisition_cost",
      label_id: "Nilai Investasi",
      label_en: "Cost",
      render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
    },
    {
      key: "payback_progress_pct",
      label_id: "Progress ROI",
      label_en: "ROI Progress",
      render: (v, row) => (
        <div className="space-y-1">
          <span className="font-mono text-xs font-semibold tabular-nums">{String(v ?? "0")}%</span>
          <StatusBadge
            label={row.is_paid_back ? "Balik Modal" : `Sisa Est. ${row.estimated_months_to_payback ?? "-"} bln`}
            tone={row.is_paid_back ? "success" : "info"}
          />
        </div>
      ),
    },
    {
      key: "remaining_to_payback",
      label_id: "Sisa Balik Modal",
      label_en: "Remaining",
      render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Total Investasi CapEx</p>
          <MoneyText value={totalCost.toFixed(4)} className="mt-1 block font-mono text-lg font-bold tabular-nums" />
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Sisa Target Balik Modal</p>
          <MoneyText value={totalRemaining.toFixed(4)} className="mt-1 block font-mono text-lg font-bold tabular-nums" />
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-xs text-[var(--text-muted)]">Jumlah Aset Aktif</p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums">{items.length} Aset</p>
        </SurfaceCard>
      </div>

      <SurfaceCard className="p-4">
        <h2 className="mb-3 text-base font-bold">Catat Investasi Peralatan (CapEx)</h2>
        {msg ? <p className="mb-2 text-xs text-[var(--text-muted)]">{msg}</p> : null}
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="grid gap-3 text-sm md:grid-cols-5"
        >
          <input required placeholder="Nama alat (mis. Oven Deck)" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 md:col-span-2" />
          <input required type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2" />
          <input required type="number" min="1" placeholder="Harga (Rp)" value={acquisitionCost} onChange={(e) => setAcquisitionCost(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 font-mono tabular-nums" />
          <input type="number" min="1" placeholder="Target (bln)" value={targetMonths} onChange={(e) => setTargetMonths(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 font-mono tabular-nums" />
          <input placeholder="Catatan (opsional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 md:col-span-4" />
          <ActionButton type="submit" disabled={createMut.isPending}>
            {createMut.isPending ? "Menyimpan..." : "Simpan CapEx"}
          </ActionButton>
        </form>
      </SurfaceCard>

      <SurfaceCard className="p-4">
        {items.length === 0 ? (
          <EmptyState title="Belum ada aset CapEx" description="Catat pembelian mesin oven, mixer, atau chiller untuk memantau estimasi balik modal." />
        ) : (
          <CraftTable<CapexRow>
            tableId="finance-capex-table"
            tier="enterprise"
            language="id"
            data={items as CapexRow[]}
            columns={columns}
            actions={(row) => (
              <button
                type="button"
                onClick={() => deleteMut.mutate(String(row.id))}
                className="h-8 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-bg)]/50 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
              >
                Hapus
              </button>
            )}
          />
        )}
      </SurfaceCard>
    </div>
  );
}
