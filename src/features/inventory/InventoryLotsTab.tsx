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
import type { MasterRefItem } from "@/lib/f3-api";
import {
  listInventoryLots,
  writeOffInventoryLot,
  type InventoryLotDto,
  type WriteOffSourceContext,
} from "@/lib/f4-api";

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
      setMsg("Write-off lot berhasil dicatat.");
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal melakukan write-off."),
  });

  function submitWriteOff(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    woMut.mutate();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select value={outletFilter} onChange={(e) => setOutletFilter(e.target.value)} aria-label="Filter outlet" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs">
          <option value="">Semua Outlet</option>
          {(outletsQ.data?.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <input value={expDays} onChange={(e) => setExpDays(e.target.value)} type="number" min={0} placeholder="Exp ≤ N hari" className="w-36 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs" />
      </div>

      {woTarget ? (
        <SurfaceCard>
          <h3 className="text-sm font-semibold">Write-Off Lot: {woTarget.lot_code} ({woTarget.item_name})</h3>
          <form onSubmit={submitWriteOff} className="mt-3 grid gap-2 md:grid-cols-4">
            <input value={woQty} onChange={(e) => setWoQty(e.target.value)} placeholder={`Qty (maks ${woTarget.qty_remaining})`} required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs" />
            <select value={woReasonId || reasonsQ.data?.data[0]?.id || ""} onChange={(e) => setWoReasonId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs">
              {(reasonsQ.data?.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <select value={woCtx} onChange={(e) => setWoCtx(e.target.value as WriteOffSourceContext)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs">
              <option value="EXPIRED">EXPIRED</option>
              <option value="SPOILAGE">SPOILAGE</option>
              <option value="DAMAGED_RETURN">DAMAGED_RETURN</option>
              <option value="MANUAL">MANUAL</option>
            </select>
            <input value={woNotes} onChange={(e) => setWoNotes(e.target.value)} placeholder="Catatan (opsional)" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs" />
            <ActionButton type="submit" variant="danger" disabled={woMut.isPending}>Konfirmasi Write-Off</ActionButton>
            <ActionButton type="button" variant="secondary" onClick={() => setWoTarget(null)}>Batal</ActionButton>
          </form>
        </SurfaceCard>
      ) : null}
      {msg ? <p className="text-xs font-medium text-[var(--primary)]">{msg}</p> : null}

      {lotsQ.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {lotsQ.isError ? <ErrorState message={lotsQ.error.message} onRetry={() => void lotsQ.refetch()} /> : null}
      {!lotsQ.isLoading && !lotsQ.isError && (lotsQ.data?.data.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada lot persediaan" description="Lot akan muncul otomatis setelah pembelian bahan atau batch produksi selesai." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(lotsQ.data?.data ?? []).map((lot) => (
          <SurfaceCard key={lot.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)]">{lot.lot_code} · {lot.item_sku}</p>
                <p className="font-semibold">{lot.item_name}</p>
              </div>
              <StatusBadge label={lot.source_type} tone={lot.has_negative_conflict ? "danger" : "info"} />
            </div>
            <div className="mt-2 space-y-1 text-xs">
              <div className="flex justify-between"><span>Sisa Qty:</span><span className="font-semibold">{lot.qty_remaining}</span></div>
              <div className="flex justify-between"><span>Nilai Sisa:</span><MoneyText value={lot.remaining_value} /></div>
              <div className="flex justify-between"><span>Actual Cost/Unit:</span><MoneyText value={lot.actual_unit_cost} /></div>
              <div className="flex justify-between"><span>Expiry:</span><span>{lot.expiry_date ?? "—"}</span></div>
            </div>
            {Number(lot.qty_remaining) > 0 ? (
              <div className="mt-3 flex justify-end">
                <ActionButton variant="secondary" onClick={() => { setWoTarget(lot); setWoQty(lot.qty_remaining); }}>
                  Write-Off
                </ActionButton>
              </div>
            ) : null}
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
