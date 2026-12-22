"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import {
  closeShift,
  listShifts,
  makeIdemKey,
  openShift,
  type CashierShift,
} from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";

interface OutletOption {
  id: string;
  name: string;
}

function formatRp(val?: string | null): string {
  const num = Number(val ?? 0);
  return `Rp ${Number.isFinite(num) ? Math.round(num).toLocaleString("id-ID") : "0"}`;
}

export function ShiftsConsole() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const [shifts, setShifts] = useState<CashierShift[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [outletId, setOutletId] = useState("");
  const [openingCash, setOpeningCash] = useState("200000");
  const [closingShift, setClosingShift] = useState<CashierShift | null>(null);
  const [actualCash, setActualCash] = useState("");
  const [varianceReason, setVarianceReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token || !tenantId) return;
    setLoading(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const [sRes, oRes] = await Promise.all([
        listShifts(auth),
        tenantRequest<OutletOption[]>("/outlets", { method: "GET" }, auth),
      ]);
      setShifts(sRes.data ?? []);
      const list = oRes.data ?? [];
      setOutlets(list);
      if (!outletId && list.length > 0) setOutletId(list[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data shift.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, outletId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleOpen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token || !tenantId || !outletId) return;
    setBusy(true);
    setError(null);
    try {
      await openShift(
        { token, tenantId },
        { outlet_id: outletId, opening_cash: openingCash, device_id: "WEB-POS" },
        makeIdemKey("shift-open"),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuka shift.");
    } finally {
      setBusy(false);
    }
  }

  async function handleClose(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token || !tenantId || !closingShift) return;
    setBusy(true);
    setError(null);
    try {
      await closeShift({ token, tenantId }, closingShift.id, {
        actual_counted_cash: actualCash,
        variance_reason: varianceReason.trim() || undefined,
      });
      setClosingShift(null);
      setActualCash("");
      setVarianceReason("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menutup shift.");
    } finally {
      setBusy(false);
    }
  }

  const openShiftRow = shifts.find((s) => s.status === "OPEN");

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Konsol Shift Kasir</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Buka shift sebelum transaksi Web POS dan kunci selisih kas fisik saat tutup shift (`SP-08`).
          </p>
        </div>
        {openShiftRow ? (
          <StatusBadge label={`Shift Aktif · ${formatRp(openShiftRow.opening_cash)}`} tone="success" />
        ) : (
          <StatusBadge label="Belum Ada Shift OPEN" tone="warning" />
        )}
      </header>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      <SurfaceCard className="space-y-3">
        <h2 className="text-base font-semibold">Buka Shift Baru</h2>
        <form onSubmit={handleOpen} className="grid gap-3 sm:grid-cols-3">
          <select
            value={outletId}
            onChange={(e) => setOutletId(e.target.value)}
            required
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            step="1000"
            required
            value={openingCash}
            onChange={(e) => setOpeningCash(e.target.value)}
            placeholder="Modal Kas Awal (Rp)"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums"
          />
          <ActionButton type="submit" disabled={busy || !outletId}>
            {busy ? "Membuka..." : "Buka Shift"}
          </ActionButton>
        </form>
      </SurfaceCard>

      {loading ? (
        <SkeletonBlock className="h-48 w-full" />
      ) : shifts.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat shift"
          description="Buka shift pertama Anda untuk mulai melayani transaksi Web POS."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shifts.map((r) => {
            const varianceNum = r.cash_variance ? Number(r.cash_variance) : null;
            return (
              <SurfaceCard key={r.id} className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge
                    label={r.status}
                    tone={r.status === "OPEN" ? "success" : "neutral"}
                  />
                  <span className="font-mono text-[var(--text-muted)]">
                    {r.device_id ?? "WEB-POS"}
                  </span>
                </div>
                <div className="space-y-1 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Modal Awal</span>
                    <span>{formatRp(r.opening_cash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Ekspektasi</span>
                    <span>{r.expected_cash ? formatRp(r.expected_cash) : "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Selisih</span>
                    <span
                      className={
                        varianceNum === null
                          ? ""
                          : varianceNum === 0
                            ? "font-semibold text-[var(--success)]"
                            : "font-semibold text-[var(--danger)]"
                      }
                    >
                      {r.cash_variance ? formatRp(r.cash_variance) : "—"}
                    </span>
                  </div>
                </div>
                {r.status === "OPEN" ? (
                  <ActionButton
                    type="button"
                    onClick={() => {
                      setClosingShift(r);
                      setActualCash(r.opening_cash);
                    }}
                    className="w-full text-xs"
                  >
                    Tutup Shift
                  </ActionButton>
                ) : (
                  <div className="text-[var(--text-muted)]">
                    {r.variance_reason || "Seimbang"}
                  </div>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {closingShift ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
          <SurfaceCard className="w-full max-w-md space-y-4">
            <h2 className="text-lg font-bold">Tutup Shift Kasir (`SP-08`)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Modal awal: <span className="font-mono">{formatRp(closingShift.opening_cash)}</span>.
              Jika uang fisik berbeda dari catatan sistem, alasan wajib diisi.
            </p>
            <form onSubmit={handleClose} className="space-y-3 text-sm">
              <label className="block space-y-1">
                <span className="font-medium">Uang Fisik Dihitung (Rp)</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={actualCash}
                  onChange={(e) => setActualCash(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium">Alasan Selisih (wajib bila selisih != 0)</span>
                <input
                  type="text"
                  value={varianceReason}
                  onChange={(e) => setVarianceReason(e.target.value)}
                  placeholder="Contoh: kembalian kurang Rp 2.000"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                />
              </label>
              <div className="flex gap-2">
                <ActionButton type="submit" disabled={busy} className="flex-1">
                  {busy ? "Mengunci..." : "Kunci & Tutup Shift"}
                </ActionButton>
                <ActionButton
                  type="button"
                  onClick={() => setClosingShift(null)}
                  className="bg-[var(--surface-elevated)] text-[var(--text)]"
                >
                  Batal
                </ActionButton>
              </div>
            </form>
          </SurfaceCard>
        </div>
      ) : null}
    </div>
  );
}
