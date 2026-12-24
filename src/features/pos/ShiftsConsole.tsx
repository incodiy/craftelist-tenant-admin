"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  StatCard,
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

type ShiftRow = CashierShift & Record<string, unknown>;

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
  const closedCount = shifts.filter((s) => s.status !== "OPEN").length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Shift Kasir</h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Buka shift sebelum transaksi kasir dan catat selisih uang fisik saat menutup shift.
          </p>
        </div>
        {openShiftRow ? (
          <StatusBadge label={`Shift Aktif · ${formatRp(openShiftRow.opening_cash)}`} tone="success" dot />
        ) : (
          <StatusBadge label="Belum Ada Shift Terbuka" tone="warning" dot />
        )}
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total Riwayat Shift" value={shifts.length} tone="neutral" loading={loading} />
        <StatCard
          label="Shift Aktif"
          value={openShiftRow ? "1 Terbuka" : "0"}
          subtitle={openShiftRow ? `Modal: ${formatRp(openShiftRow.opening_cash)}` : "Buka shift untuk mulai transaksi"}
          tone={openShiftRow ? "success" : "warning"}
          pulse={Boolean(openShiftRow)}
          loading={loading}
        />
        <StatCard label="Shift Selesai" value={closedCount} tone="info" loading={loading} />
      </div>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      <SurfaceCard className="space-y-3">
        <h2 className="text-base font-bold text-[var(--text)]">Buka Shift Baru</h2>
        <form onSubmit={handleOpen} className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <CraftSelect
            id="shift-outlet"
            label="Outlet"
            value={outletId}
            onChange={setOutletId}
            options={outlets.map((o) => ({ value: o.id, label: o.name }))}
          />
          <div className="space-y-1.5">
            <label htmlFor="shift-cash" className="block text-xs font-semibold text-[var(--text)]">Modal Kas Awal (Rp)</label>
            <input
              id="shift-cash"
              type="number"
              min="0"
              step="1000"
              required
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
            />
          </div>
          <ActionButton type="submit" disabled={busy || !outletId} className="min-h-10">
            {busy ? "Membuka..." : "+ Buka Shift"}
          </ActionButton>
        </form>
      </SurfaceCard>

      <CraftTable<ShiftRow>
        tableId="tenant-shifts-table"
        tier="enterprise"
        language="id"
        data={shifts as ShiftRow[]}
        isLoading={loading}
        searchPlaceholder="Cari status atau perangkat..."
        emptyMessage="Belum ada riwayat shift. Buka shift pertama untuk mulai transaksi."
        enableExport
        exportFilename="craftelist-shifts"
        onRefresh={() => void loadData()}
        columns={[
          {
            key: "status",
            label_id: "Status",
            label_en: "Status",
            sortable: true,
            render: (v) => (
              <StatusBadge
                label={v === "OPEN" ? "Terbuka" : "Ditutup"}
                tone={v === "OPEN" ? "success" : "neutral"}
                dot
              />
            ),
          },
          {
            key: "device_id",
            label_id: "Perangkat",
            label_en: "Device",
            render: (v) => <span className="font-mono text-xs text-[var(--text-muted)]">{String(v ?? "Web POS")}</span>,
          },
          {
            key: "opening_cash",
            label_id: "Modal Awal",
            label_en: "Opening Cash",
            align: "right",
            render: (v) => <span className="font-mono text-xs font-semibold tabular-nums">{formatRp(String(v ?? "0"))}</span>,
          },
          {
            key: "expected_cash",
            label_id: "Ekspektasi Sistem",
            label_en: "Expected",
            align: "right",
            render: (v) => <span className="font-mono text-xs tabular-nums">{v ? formatRp(String(v)) : "—"}</span>,
          },
          {
            key: "cash_variance",
            label_id: "Selisih",
            label_en: "Variance",
            align: "right",
            render: (v) => {
              if (v === null || v === undefined || v === "") return <span className="text-xs text-[var(--text-muted)]">—</span>;
              const num = Number(v);
              return (
                <span className={`font-mono text-xs font-bold tabular-nums ${num === 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}`}>
                  {formatRp(String(v))}
                </span>
              );
            },
          },
          {
            key: "variance_reason",
            label_id: "Catatan",
            label_en: "Note",
            render: (v) => <span className="text-xs text-[var(--text-muted)]">{v ? String(v) : "Seimbang"}</span>,
          },
        ]}
        actions={(row) =>
          row.status === "OPEN" ? (
            <button
              type="button"
              onClick={() => {
                setClosingShift(row);
                setActualCash(row.opening_cash);
              }}
              className="h-8 rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
            >
              Tutup Shift
            </button>
          ) : null
        }
      />

      {closingShift ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
          <SurfaceCard className="w-full max-w-md space-y-4">
            <h2 className="text-lg font-bold text-[var(--text)]">Tutup Shift Kasir</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Modal awal: <span className="font-mono font-semibold text-[var(--text)]">{formatRp(closingShift.opening_cash)}</span>.
              Jika uang fisik berbeda dari catatan sistem, alasan wajib diisi.
            </p>
            <form onSubmit={handleClose} className="space-y-3 text-sm">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Uang Fisik Dihitung (Rp)</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={actualCash}
                  onChange={(e) => setActualCash(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text)]">Alasan Selisih (bila tidak seimbang)</label>
                <input
                  type="text"
                  value={varianceReason}
                  onChange={(e) => setVarianceReason(e.target.value)}
                  placeholder="Contoh: kembalian kurang Rp 2.000"
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3"
                />
              </div>
              <div className="flex gap-2">
                <ActionButton type="submit" disabled={busy} className="flex-1">
                  {busy ? "Mengunci..." : "Kunci & Tutup Shift"}
                </ActionButton>
                <ActionButton type="button" variant="secondary" onClick={() => setClosingShift(null)}>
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
