"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ActionButton,
  Clock,
  ContextualGuideBanner,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  Download,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  Flame,
  formatIdr,
  Maximize2,
  Minimize2,
  ReceiptText,
  RefreshCw,
  SkeletonBlock,
  StatCard,
  SurfaceCard,
  Wallet,
} from "@craftelist/ui/primitives";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { getPnlAnalytics } from "@/lib/f7-api";
import {
  computePnlPresetRange,
  exportPnlReport,
  formatDeltaPct,
  formatPct,
  PNL_CHANNEL_OPTIONS,
  PNL_PRESETS,
  type PnlPresetKey,
} from "@/lib/pnl-utils";
import { useTenantContextStore } from "@/stores/tenant-context";
import type { FeedbackState } from "@/features/inventory/inventory-labels";
import { PnlCharts } from "./PnlCharts";
import { PnlExpenseCategoriesPanel, PnlOutletTable } from "./PnlOutletTable";
import { PnlStatementCard } from "./PnlStatementCard";

type PnlTab = "statement" | "outlets" | "categories";

export function PnlReportHub() {
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const { isFullscreen, toggleFullscreen } = useFullscreen({ nativeOnly: true, exitOnUnmount: false });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    hydrate();
    setHydrated(true);
  }, [hydrate]);

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const { todayIso, monthStartIso, timeZone, isLoading: tzLoading } = useTenantTimezone(auth);
  const isOwner = activeRole === "OWNER";

  const [preset, setPreset] = useState<PnlPresetKey | "custom">("month");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [channel, setChannel] = useState("");
  const [compare, setCompare] = useState(true);
  const [tab, setTab] = useState<PnlTab>("statement");
  const [selectedOutletOverride, setSelectedOutletOverride] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState<"CSV" | "XLSX" | "PDF" | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (!tzLoading && !dateFrom && !dateTo) {
      setDateFrom(monthStartIso);
      setDateTo(todayIso);
    }
  }, [tzLoading, monthStartIso, todayIso, dateFrom, dateTo]);

  const effOutletId = selectedOutletOverride || outletIdParam;

  const q = useQuery({
    queryKey: ["finance", "pnl-analytics", activeTenantId, effOutletId ?? "all", dateFrom, dateTo, channel, compare],
    queryFn: () =>
      getPnlAnalytics(
        {
          date_from: dateFrom,
          date_to: dateTo,
          outlet_id: effOutletId,
          channel: channel || undefined,
          compare,
        },
        auth,
      ),
    enabled: Boolean(hydrated && accessToken && activeTenantId && isOwner && dateFrom && dateTo),
  });

  function applyPreset(key: PnlPresetKey) {
    const r = computePnlPresetRange(key, todayIso);
    setPreset(key);
    setDateFrom(r.from);
    setDateTo(r.to);
  }

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setFeedback(null);
    try {
      const res = await q.refetch();
      if (res.error) throw res.error;
      const ts = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setFeedback({ kind: "success", text: `Laporan Laba Rugi diperbarui (${ts}).` });
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memuat ulang laporan." });
    } finally {
      setRefreshing(false);
    }
  }

  async function handleExport(fmt: "CSV" | "XLSX" | "PDF") {
    if (exporting || !dateFrom || !dateTo) return;
    setExporting(fmt);
    setFeedback(null);
    try {
      const res = await exportPnlReport({ format: fmt, date_from: dateFrom, date_to: dateTo, outlet_id: effOutletId }, auth);
      setFeedback({ kind: "success", text: res.message });
    } catch (e) {
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : `Gagal mengekspor ${fmt}.` });
    } finally {
      setExporting(null);
    }
  }

  if (!hydrated || (Boolean(activeTenantId) && !activeRole)) {
    return <SkeletonBlock className="h-64 w-full" />;
  }

  if (!isOwner) {
    return (
      <SurfaceCard className="border-[var(--warning)]/40 bg-[var(--warning-bg)]/40 p-5 text-sm text-[var(--warning-fg)]">
        Laporan Laba Rugi dan ringkasan arus kas pribadi bersifat ketat khusus <strong>Pemilik Usaha (OWNER)</strong> sesuai isolasi privasi <code>ADR-016</code>.
      </SurfaceCard>
    );
  }

  const analytics = q.data?.data;
  const cur = analytics?.current;
  const deltas = compare ? analytics?.deltas : null;
  const netPositive = cur ? Number(cur.net_business_profit) >= 0 : true;
  const isAllZero =
    cur &&
    Number(cur.gross_revenue_completed) === 0 &&
    Number(cur.refund_contra_revenue) === 0 &&
    Number(cur.total_operating_expenses) === 0 &&
    Number(cur.dp_forfeit_other_income) === 0;

  return (
    <div className={isFullscreen ? "space-y-4 p-4" : "space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CraftSlidingTabs<PnlTab>
          activeId={tab}
          ariaLabel="Tab Laporan Laba Rugi"
          onChange={setTab}
          tabs={[
            { id: "statement", label: "Rincian & Grafik" },
            { id: "outlets", label: `Per Cabang (${analytics?.by_outlet.length ?? 0})` },
            { id: "categories", label: `Kategori Beban (${analytics?.expense_by_category.length ?? 0})` },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton variant="secondary" disabled={refreshing || !dateFrom} onClick={() => void handleRefresh()}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            {refreshing ? "Memuat..." : "Muat Ulang"}
          </ActionButton>
          {(["CSV", "XLSX", "PDF"] as const).map((fmt) => (
            <ActionButton
              key={fmt}
              variant="secondary"
              disabled={exporting !== null || !dateFrom}
              onClick={() => void handleExport(fmt)}
            >
              <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              {exporting === fmt ? "..." : fmt}
            </ActionButton>
          ))}
          <ActionButton variant="secondary" onClick={() => void toggleFullscreen()}>
            {isFullscreen ? <Minimize2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />}
            {isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
          </ActionButton>
        </div>
      </div>

      <ContextualGuideBanner
        storageKey="reports-pnl-guide"
        title="Cara Kerja Laporan Laba Rugi (Dual-Costing, Bebas Penghitungan Ganda)"
        summary="Omzet mengecualikan PPN & ongkir pass-through. Direct COGS dihitung dari lot stok aktual. Beban mencakup OpEx, Gaji, Waste P&L, Penyusutan CapEx, serta Fee MDR/PPN Gateway. Kas PRIBADI terisolasi mutlak."
        defaultOpen={false}
        compact
        items={[
          { term: "Ketat OWNER (ADR-016)", description: "Endpoint /finance/pnl, /finance/pnl/analytics, dan ekspor PROFIT_AND_LOSS hanya dapat diakses Pemilik Usaha agar nominal kas pribadi tidak pernah bocor." },
          { term: "Basis Tanggal", description: `Seluruh perhitungan memakai zona waktu tenant (${timeZone}): omzet pada completed_at, refund/DP hangus pada paid_at, beban kas pada occurred_at, fee gateway pada payout_date, dan penyusutan pada bulan periode.` },
          { term: "Ekspor Snapshot PDF", description: "CSV & XLSX diunduh langsung; PDF diproses worker secara async dan disimpan terenkripsi di storage privat (akses dari Pusat Ekspor)." },
        ]}
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {PNL_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => applyPreset(p.key)}
                className={`min-h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-semibold transition ${
                  preset === p.key
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:text-[var(--text)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">Zona waktu: {timeZone}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-nowrap items-center gap-2">
            <div className="w-40 shrink-0">
              <CraftDateInput id="pnl-from" ariaLabel="Dari Tanggal" value={dateFrom} max={dateTo || undefined} allowClear={false} onChange={(v) => { setPreset("custom"); setDateFrom(v); }} />
            </div>
            <span className="shrink-0 text-xs text-[var(--text-muted)]">s.d.</span>
            <div className="w-40 shrink-0">
              <CraftDateInput id="pnl-to" ariaLabel="Sampai Tanggal" value={dateTo} min={dateFrom || undefined} allowClear={false} onChange={(v) => { setPreset("custom"); setDateTo(v); }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-44">
              <CraftSelect id="pnl-channel" value={channel} onChange={setChannel} options={PNL_CHANNEL_OPTIONS} />
            </div>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              Bandingkan periode lalu
            </label>
            {selectedOutletOverride ? (
              <button type="button" onClick={() => setSelectedOutletOverride("")} className="cursor-pointer rounded-full border border-[var(--primary)] bg-[var(--primary)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
                Reset filter cabang ×
              </button>
            ) : null}
          </div>
        </div>
      </SurfaceCard>

      {q.isLoading || tzLoading ? (
        <SkeletonBlock className="h-72 w-full" />
      ) : q.isError ? (
        <ErrorState message={q.error instanceof Error ? q.error.message : "Gagal memuat analitik Laba Rugi."} onRetry={() => void q.refetch()} />
      ) : analytics && cur ? (
        <>
          {cur.zero_cogs_orders_count > 0 ? (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/45 px-4 py-2.5 text-xs text-[var(--warning-fg)]">
              <strong>Peringatan Validitas HPP:</strong> Ditemukan <strong>{cur.zero_cogs_orders_count}</strong> pesanan selesai dengan Direct COGS Rp 0 — margin kotor mungkin tampak lebih tinggi dari nilai riil.{" "}
              <Link href="/orders" className="font-semibold underline">Periksa Pesanan →</Link>
            </div>
          ) : null}
          {cur.refund_prior_period_count > 0 ? (
            <div className="rounded-xl border border-[var(--info)]/35 bg-[var(--info-bg)]/40 px-4 py-2.5 text-xs text-[var(--info-fg)]">
              <strong>Catatan Beda Periode Refund:</strong> {cur.refund_prior_period_count} refund ({formatIdr(cur.refund_prior_period_amount)}) berasal dari pesanan yang selesai sebelum <code>{cur.date_from}</code> (basis <code>paid_at</code> vs <code>completed_at</code>).
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Omzet Bersih"
              value={formatIdr(cur.net_revenue)}
              subtitle={deltas ? `${formatDeltaPct(deltas.net_revenue.pct_delta)} vs lalu` : "Bebas PPN & ongkir"}
              icon={<ReceiptText className="h-4 w-4" />}
              tone="info"
            />
            <StatCard
              label="Laba Kotor"
              value={formatIdr(cur.gross_profit)}
              subtitle={`Margin ${formatPct(analytics.margins.gross_margin_pct)}${deltas ? ` · ${formatDeltaPct(deltas.gross_profit.pct_delta)}` : ""}`}
              icon={<Flame className="h-4 w-4" />}
              tone="success"
            />
            <StatCard
              label="Total Beban Usaha"
              value={formatIdr(cur.total_operating_expenses)}
              subtitle={deltas ? `${formatDeltaPct(deltas.total_operating_expenses.pct_delta)} vs lalu` : "OpEx+Gaji+Waste+Susut+Fee"}
              icon={<Clock className="h-4 w-4" />}
              tone="danger"
            />
            <StatCard
              label="Laba Bersih Usaha"
              value={formatIdr(cur.net_business_profit)}
              subtitle={`Net ${formatPct(analytics.margins.net_margin_pct)}${deltas ? ` · ${formatDeltaPct(deltas.net_business_profit.pct_delta)}` : ""}`}
              icon={<Wallet className="h-4 w-4" />}
              tone={netPositive ? "primary" : "danger"}
            />
            <StatCard
              label="Fee Gateway Cair"
              value={formatIdr(cur.gateway_fee_expense)}
              subtitle={`Est. belum cair ${formatIdr(analytics.unsettled_gateway_fee_est)}`}
              tone="neutral"
            />
            <StatCard
              label="Kas Pribadi (Isolasi)"
              value={formatIdr(cur.personal_cash_out)}
              subtitle="Tidak memotong laba usaha"
              tone="warning"
            />
          </div>

          {isAllZero ? (
            <EmptyState
              title="Belum ada transaksi Laba Rugi pada periode ini"
              description={
                cur.last_completed_order_date
                  ? `Transaksi selesai terakhir tercatat pada ${cur.last_completed_order_date}. Coba pilih rentang yang mencakup tanggal tersebut.`
                  : "Catat penjualan, pengeluaran kas, atau batch produksi terlebih dahulu."
              }
              actionLabel={cur.last_completed_order_date ? `Lompat ke ${cur.last_completed_order_date.slice(0, 7)}` : undefined}
              onAction={
                cur.last_completed_order_date
                  ? () => {
                      const ym = cur.last_completed_order_date!.slice(0, 7);
                      setPreset("custom");
                      setDateFrom(`${ym}-01`);
                      setDateTo(todayIso);
                    }
                  : undefined
              }
            />
          ) : tab === "statement" ? (
            <>
              <PnlCharts analytics={analytics} />
              <PnlStatementCard analytics={analytics} compareEnabled={compare} />
            </>
          ) : tab === "outlets" ? (
            <PnlOutletTable
              analytics={analytics}
              onSelectOutlet={(oid) => {
                setSelectedOutletOverride(oid === activeOutletId ? "" : oid);
                setTab("statement");
              }}
            />
          ) : (
            <PnlExpenseCategoriesPanel analytics={analytics} />
          )}
        </>
      ) : null}
    </div>
  );
}
