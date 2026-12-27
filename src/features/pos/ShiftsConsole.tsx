"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  AlertTriangle,
  ContextualGuideBanner,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  Eye,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { tenantRequest } from "@/lib/api-client";
import {
  closeShift,
  getShiftSummary,
  listShifts,
  makeIdemKey,
  openShift,
  type CashierShift,
  type ShiftSummary,
} from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { SHIFT_STATUS_LABELS, formatDecimalRupiah } from "./pos-utils";

interface OutletOption {
  id: string;
  name: string;
}

type ShiftRow = CashierShift & Record<string, unknown>;

function formatDateTime(val?: string | null): string {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ShiftsConsole() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [shifts, setShifts] = useState<CashierShift[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [outletId, setOutletId] = useState("");
  const [openModalVisible, setOpenModalVisible] = useState(false);
  const [openingCash, setOpeningCash] = useState("");
  const [closingShift, setClosingShift] = useState<CashierShift | null>(null);
  const [actualCash, setActualCash] = useState("");
  const [varianceReason, setVarianceReason] = useState("");
  const [summaryTarget, setSummaryTarget] = useState<ShiftSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    if (!token || !tenantId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const auth = { token, tenantId };
      const [sRes, oRes] = await Promise.all([
        listShifts(auth, { outletId: outletIdParam }),
        tenantRequest<OutletOption[]>("/outlets?per_page=50", { method: "GET" }, auth),
      ]);
      setShifts(sRes.data ?? []);
      const list = oRes.data ?? [];
      setOutlets(list);
      setOutletId((prev) => activeOutletId || prev || list[0]?.id || "");
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Gagal memuat data shift.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, outletIdParam, activeOutletId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleOpen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token || !tenantId || !outletId || openingCash.trim() === "") return;
    setBusy(true);
    setFeedback(null);
    try {
      await openShift(
        { token, tenantId },
        { outlet_id: outletId, opening_cash: openingCash.trim(), device_id: "WEB-POS" },
        makeIdemKey("shift-open"),
      );
      setOpeningCash("");
      setOpenModalVisible(false);
      setFeedback({ kind: "success", text: "Shift kasir berhasil dibuka." });
      await loadData();
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal membuka shift." });
    } finally {
      setBusy(false);
    }
  }

  async function handleClose(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token || !tenantId || !closingShift) return;
    setBusy(true);
    setFeedback(null);
    try {
      await closeShift({ token, tenantId }, closingShift.id, {
        actual_counted_cash: actualCash,
        variance_reason: varianceReason.trim() || undefined,
      });
      setClosingShift(null);
      setActualCash("");
      setVarianceReason("");
      setFeedback({ kind: "success", text: "Shift kasir berhasil dikunci dan ditutup." });
      await loadData();
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menutup shift." });
    } finally {
      setBusy(false);
    }
  }

  async function openSummary(shiftId: string) {
    if (!token || !tenantId) return;
    setSummaryLoading(true);
    setFeedback(null);
    try {
      const res = await getShiftSummary({ token, tenantId }, shiftId);
      setSummaryTarget(res.data);
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memuat ringkasan shift." });
    } finally {
      setSummaryLoading(false);
    }
  }

  const openShifts = shifts.filter((s) => s.status === "OPEN");
  const closedCount = shifts.length - openShifts.length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text)]">Shift Kasir</h1>
            {openShifts.length > 0 ? (
              <StatusBadge label={`${openShifts.length} Shift Aktif`} tone="success" dot />
            ) : (
              <StatusBadge label="Belum Ada Shift Terbuka" tone="warning" dot />
            )}
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Buka shift sebelum transaksi kasir dan rekonsiliasi uang fisik saat menutup shift.
          </p>
        </div>
        <ActionButton
          type="button"
          onClick={() => setOpenModalVisible(true)}
          className="min-h-10 shrink-0"
        >
          + Buka Shift
        </ActionButton>
      </header>

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Total Riwayat Shift" value={shifts.length} tone="neutral" loading={loading} />
              <StatCard
                label="Shift Aktif"
                value={openShifts.length}
                subtitle={
                  openShifts[0]
                    ? `Modal: ${formatDecimalRupiah(openShifts[0].opening_cash)}`
                    : "Buka shift untuk mulai transaksi"
                }
                tone={openShifts.length > 0 ? "success" : "warning"}
                pulse={openShifts.length > 0}
                loading={loading}
              />
              <StatCard label="Shift Selesai" value={closedCount} tone="info" loading={loading} />
            </div>

            <ContextualGuideBanner
              compact
              storageKey="pos-shifts-guide"
              defaultOpen
              title="Panduan Shift Kasir"
              summary="Setiap transaksi POS terikat ke shift terbuka. Catat modal awal sebelum berjualan dan hitung uang fisik saat menutup shift."
              items={[
                { term: "Selisih Kas", description: "Jika uang fisik berbeda dari ekspektasi sistem, alasan selisih wajib diisi untuk jejak audit." },
                { term: "Ringkasan Shift", description: "Klik ikon mata pada baris shift untuk meninjau penjualan tunai, non-tunai, dan refund." },
              ]}
            />
          </>
        }
      >

      {loadError ? <ErrorState message={loadError} onRetry={() => void loadData()} /> : null}
      {feedback ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            feedback.kind === "success"
              ? "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
              : "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
          }`}
        >
          {feedback.kind === "error" ? <AlertTriangle className="h-4 w-4 shrink-0" /> : null}
          {feedback.text}
        </div>
      ) : null}

      <CraftTable<ShiftRow>
        tableId="tenant-shifts-table"
        tier="enterprise"
        language="id"
        data={shifts as ShiftRow[]}
        isLoading={loading}
        searchPlaceholder="Cari outlet, kasir, status, atau perangkat..."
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
                label={SHIFT_STATUS_LABELS[String(v)] ?? String(v)}
                tone={v === "OPEN" ? "success" : "neutral"}
                dot
              />
            ),
          },
          {
            key: "outlet_name",
            label_id: "Outlet",
            label_en: "Outlet",
            render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v ?? "—")}</span>,
          },
          {
            key: "cashier_name",
            label_id: "Kasir",
            label_en: "Cashier",
            render: (v, row) => (
              <div className="text-xs">
                <div className="font-medium text-[var(--text)]">{String(v ?? "—")}</div>
                <div className="font-mono text-[10px] text-[var(--text-muted)]">{row.device_id ?? "Web POS"}</div>
              </div>
            ),
          },
          {
            key: "opened_at",
            label_id: "Dibuka / Ditutup",
            label_en: "Window",
            render: (v, row) => (
              <div className="font-mono text-[11px] tabular-nums">
                <div>{formatDateTime(String(v))}</div>
                <div className="text-[var(--text-muted)]">{row.closed_at ? formatDateTime(row.closed_at) : "Berjalan"}</div>
              </div>
            ),
          },
          {
            key: "opening_cash",
            label_id: "Modal Awal",
            label_en: "Opening Cash",
            align: "right",
            render: (v) => <span className="font-mono text-xs font-semibold tabular-nums">{formatDecimalRupiah(String(v ?? "0"))}</span>,
          },
          {
            key: "actual_counted_cash",
            label_id: "Uang Fisik",
            label_en: "Counted",
            align: "right",
            render: (v) => <span className="font-mono text-xs tabular-nums">{v ? formatDecimalRupiah(String(v)) : "—"}</span>,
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
                  {formatDecimalRupiah(String(v))}
                </span>
              );
            },
          },
        ]}
        actions={(row) => (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              disabled={summaryLoading}
              aria-label="Lihat ringkasan shift"
              title="Lihat ringkasan penjualan shift"
              onClick={() => void openSummary(row.id)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
            >
              <Eye className="h-4 w-4" />
            </button>
            {row.status === "OPEN" ? (
              <button
                type="button"
                onClick={() => {
                  setClosingShift(row);
                  setActualCash(row.opening_cash);
                }}
                className="h-8 rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
              >
                Tutup
              </button>
            ) : null}
          </div>
        )}
      />
      </SplitSidebarLayout>

      <DetailDrawer
        open={openModalVisible}
        onClose={() => setOpenModalVisible(false)}
        variant="modal"
        maxWidthClass="max-w-md"
        title="Buka Shift Kasir Baru"
        subtitle="Pilih outlet dan masukkan modal awal di laci kasir."
      >
        <form onSubmit={handleOpen} className="space-y-3">
          <CraftSelect
            id="shift-outlet"
            label="Outlet"
            value={outletId}
            onChange={setOutletId}
            placeholder="Pilih outlet..."
            options={outlets.map((o) => ({ value: o.id, label: o.name }))}
          />
          <label htmlFor="shift-cash" className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text)]">Modal Kas Awal (Rp) *</span>
            <input
              id="shift-cash"
              type="number"
              min="0"
              step="1000"
              required
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              placeholder="Contoh: 200000"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
            />
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={() => setOpenModalVisible(false)}>
              Batal
            </ActionButton>
            <ActionButton type="submit" disabled={busy || !outletId || openingCash.trim() === ""}>
              {busy ? "Membuka..." : "+ Buka Shift"}
            </ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <DetailDrawer
        open={Boolean(summaryTarget)}
        onClose={() => setSummaryTarget(null)}
        variant="modal"
        maxWidthClass="max-w-lg"
        title="Ringkasan Rekonsiliasi Shift"
        subtitle={
          summaryTarget
            ? `${summaryTarget.shift.outlet_name ?? "Outlet"} · Kasir: ${summaryTarget.shift.cashier_name ?? "—"}`
            : undefined
        }
      >
        {summaryTarget ? (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3">
                <div className="text-[var(--text-muted)]">Pesanan Aktif</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">{summaryTarget.orders_count}</div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3">
                <div className="text-[var(--text-muted)]">Pesanan Batal (Void)</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">{summaryTarget.voided_count}</div>
              </div>
            </div>
            <div className="space-y-1.5 rounded-xl border border-[var(--border)] p-3 font-mono tabular-nums">
              <div className="flex justify-between"><span className="font-sans text-[var(--text-muted)]">Modal Awal</span><span>{formatDecimalRupiah(summaryTarget.shift.opening_cash)}</span></div>
              <div className="flex justify-between"><span className="font-sans text-[var(--text-muted)]">Penjualan Tunai</span><span>{formatDecimalRupiah(summaryTarget.cash_sales)}</span></div>
              <div className="flex justify-between"><span className="font-sans text-[var(--text-muted)]">Penjualan Non-Tunai</span><span>{formatDecimalRupiah(summaryTarget.non_cash_sales)}</span></div>
              <div className="flex justify-between text-[var(--danger-fg)]"><span className="font-sans">Refund Tunai</span><span>-{formatDecimalRupiah(summaryTarget.cash_refunds)}</span></div>
              <div className="flex justify-between border-t border-[var(--border)] pt-1.5 font-bold"><span className="font-sans">Ekspektasi Kas Laci</span><span>{formatDecimalRupiah(summaryTarget.expected_cash)}</span></div>
              <div className="flex justify-between"><span className="font-sans text-[var(--text-muted)]">Selisih Kas</span><span className={Number(summaryTarget.net_cash_delta) === 0 ? "text-[var(--success-fg)]" : "text-[var(--danger-fg)]"}>{formatDecimalRupiah(summaryTarget.net_cash_delta)}</span></div>
            </div>
            {summaryTarget.shift.variance_reason ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-2.5 text-[var(--text-muted)]">
                Alasan selisih: <strong className="text-[var(--text)]">{summaryTarget.shift.variance_reason}</strong>
              </p>
            ) : null}
          </div>
        ) : null}
      </DetailDrawer>

      <DetailDrawer
        open={Boolean(closingShift)}
        onClose={() => setClosingShift(null)}
        variant="modal"
        maxWidthClass="max-w-md"
        title="Tutup Shift Kasir"
        subtitle={closingShift ? `Modal awal: ${formatDecimalRupiah(closingShift.opening_cash)}` : undefined}
      >
        {closingShift ? (
          <form onSubmit={handleClose} className="space-y-3 text-sm">
            <p className="text-xs text-[var(--text-muted)]">
              Jika uang fisik berbeda dari ekspektasi sistem, alasan selisih wajib diisi (SP-08).
            </p>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--text)]">Uang Fisik Dihitung (Rp)</span>
              <input
                type="number"
                min="0"
                required
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono tabular-nums"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--text)]">Alasan Selisih (bila tidak seimbang)</span>
              <input
                type="text"
                value={varianceReason}
                onChange={(e) => setVarianceReason(e.target.value)}
                placeholder="Contoh: kembalian kurang Rp 2.000"
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3"
              />
            </label>
            <div className="flex gap-2">
              <ActionButton type="submit" disabled={busy} className="flex-1">
                {busy ? "Mengunci..." : "Kunci & Tutup Shift"}
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={() => setClosingShift(null)}>
                Batal
              </ActionButton>
            </div>
          </form>
        ) : null}
      </DetailDrawer>
    </div>
  );
}
