"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  EmptyState,
  ErrorState,
  RefreshCw,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  X,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchOwnerCockpit, type RevenueSeriesPoint } from "@/lib/cockpit-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { CockpitActionCenter } from "./CockpitActionCenter";
import { CockpitBreakdownDonut, type DonutTabMode } from "./CockpitBreakdownDonut";
import { CockpitDrilldownTable, type DrilldownMode } from "./CockpitDrilldownTable";
import { CockpitHeroChart, type HeroChartMode } from "./CockpitHeroChart";
import { CockpitKpiRow } from "./CockpitKpiRow";
import { CockpitOperationalPulse } from "./CockpitOperationalPulse";
import { CockpitTopSkusCard } from "./CockpitTopSkusCard";
import { OperationalPulseDashboard } from "./OperationalPulseDashboard";
import {
  ALL_PERIOD_LABELS,
  CHANNEL_LABELS,
  ENTRY_KIND_LABELS,
  EXTENDED_PERIOD_OPTIONS,
  formatDateId,
  formatRpExact,
  getJakartaTodayIso,
  ORDER_STATUS_LABELS,
  PRIMARY_PERIOD_OPTIONS,
  validateCustomRange,
  type CockpitPreset,
} from "./cockpit-utils";

export function OwnerCockpitDashboard() {
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const todayIso = getJakartaTodayIso();
  const [outletId, setOutletId] = useState("");
  const [preset, setPreset] = useState<CockpitPreset>("30d");
  const [customFrom, setCustomFrom] = useState(todayIso);
  const [customTo, setCustomTo] = useState(todayIso);
  const [appliedCustom, setAppliedCustom] = useState<{ from: string; to: string } | null>(null);
  const [customErr, setCustomErr] = useState<string | null>(null);

  const [heroMode, setHeroMode] = useState<HeroChartMode>("trend");
  const [donutTab, setDonutTab] = useState<DonutTabMode>("cash");
  const [drillMode, setDrillMode] = useState<DrilldownMode>("orders");

  // Cross-filters synced across charts and drill-down table
  const [channel, setChannel] = useState<string | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [entryKind, setEntryKind] = useState<string | null>(null);
  const [focusRange, setFocusRange] = useState<{ start: string; end: string } | null>(null);

  // Hydrate initial filters from URL query once
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const p = sp.get("preset") as CockpitPreset | null;
    const oid = sp.get("outlet_id");
    const ch = sp.get("channel");
    const f = sp.get("from");
    const t = sp.get("to");
    if (oid) setOutletId(oid);
    if (ch) setChannel(ch);
    if (p && p in ALL_PERIOD_LABELS) {
      setPreset(p);
      if (p === "custom" && f && t && !validateCustomRange(f, t)) {
        setCustomFrom(f);
        setCustomTo(t);
        setAppliedCustom({ from: f, to: t });
      }
    }
  }, []);

  // Sync key filters back into URL cleanly
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams();
    if (preset !== "30d") sp.set("preset", preset);
    if (outletId) sp.set("outlet_id", outletId);
    if (channel) sp.set("channel", channel);
    if (preset === "custom" && appliedCustom) {
      sp.set("from", appliedCustom.from);
      sp.set("to", appliedCustom.to);
    }
    const qs = sp.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [preset, outletId, channel, appliedCustom]);

  const isOwner = activeRole === "OWNER";
  const auth = { token: accessToken, tenantId: activeTenantId };

  const query = useQuery({
    queryKey: [
      "owner-cockpit",
      activeTenantId,
      outletId,
      preset,
      appliedCustom?.from ?? "",
      appliedCustom?.to ?? "",
      channel ?? "",
    ],
    queryFn: () =>
      fetchOwnerCockpit(auth, {
        outletId: outletId || undefined,
        preset,
        dateFrom: preset === "custom" ? appliedCustom?.from : undefined,
        dateTo: preset === "custom" ? appliedCustom?.to : undefined,
        channel: channel ?? undefined,
      }),
    enabled: Boolean(
      accessToken &&
        activeTenantId &&
        isOwner &&
        (preset !== "custom" || Boolean(appliedCustom)),
    ),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-xl space-y-4 p-6">
        <EmptyState
          title="Sesi Craftelist belum aktif"
          description="Masuk dengan akun bakery Anda untuk membuka Owner Cockpit dan operasional harian."
        />
        <Link href="/login" className="inline-block text-sm font-semibold text-[var(--primary)] underline">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  if (!isOwner) {
    return <OperationalPulseDashboard auth={auth} roleLabel={activeRole || "STAF"} />;
  }

  const selectPreset = (next: CockpitPreset) => {
    setFocusRange(null);
    setCustomErr(null);
    setPreset(next);
    if (next === "custom") {
      const startFallback = query.data?.data?.period.date_from ?? todayIso;
      setCustomFrom(startFallback);
      setCustomTo(todayIso);
      setAppliedCustom({ from: startFallback, to: todayIso });
    }
  };

  const applyCustomRange = () => {
    const err = validateCustomRange(customFrom, customTo);
    setCustomErr(err);
    if (!err) {
      setFocusRange(null);
      setAppliedCustom({ from: customFrom, to: customTo });
    }
  };

  const resetAllFilters = () => {
    setOutletId("");
    setChannel(null);
    setPaymentMethodId(null);
    setOrderStatus(null);
    setEntryKind(null);
    setFocusRange(null);
    setPreset("30d");
    setCustomErr(null);
  };

  const scrollToEl = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSelectBucket = (pt: RevenueSeriesPoint) => {
    setFocusRange((prev) =>
      prev && prev.start === pt.bucket_start && prev.end === pt.bucket_end
        ? null
        : { start: pt.bucket_start, end: pt.bucket_end },
    );
    setDrillMode("orders");
  };

  if (query.isLoading) return <SkeletonBlock className="h-[520px] w-full" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  const data = query.data?.data;
  if (!data) return null;

  const activeOutletName = data.outlets.find((o) => o.outlet_id === outletId)?.outlet_name;
  const activePmName = data.payment_method_mix.find((p) => p.payment_method_id === paymentMethodId)?.name;
  const hasCrossFilters = Boolean(outletId || channel || paymentMethodId || orderStatus || entryKind || focusRange);
  const overdueTotal = data.po_pipeline.reduce((a, s) => a + s.overdue_pickup_count, 0);
  const awaitingVerif =
    data.po_pipeline.find((s) => s.status === "AWAITING_VERIFICATION")?.orders_count ?? 0;
  const isTodayEmpty =
    data.period.preset === "today" && Number(data.today_revenue) === 0 && Boolean(data.last_completed_order_hint);

  return (
    <div className="space-y-4">
      {/* Sticky Command Header */}
      <SurfaceCard className="sticky top-[62px] z-20 space-y-3 border-[var(--border)]/90 bg-[var(--surface)]/92 p-4 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
              Owner Cockpit Lintas Outlet
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Data live per {formatDateId(data.as_of_date)} · Rentang aktif:{" "}
              <strong className="text-[var(--text)]">
                {formatDateId(data.period.date_from)} – {formatDateId(data.period.date_to)}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CraftSelect
              id="cockpit-outlet-filter"
              value={outletId}
              onChange={(v) => {
                setFocusRange(null);
                setOutletId(v);
              }}
              className="w-48"
              options={[
                { value: "", label: `Semua Outlet (${data.outlets.length})` },
                ...data.outlets.map((o) => ({ value: o.outlet_id, label: o.outlet_name })),
              ]}
            />
            <button
              type="button"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${query.isFetching ? "animate-spin" : ""}`} />
              Segarkan
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CraftSlidingTabs
            ariaLabel="Preset Periode Cepat"
            activeId={PRIMARY_PERIOD_OPTIONS.some((p) => p.id === preset) ? preset : ""}
            onChange={(v) => selectPreset(v as CockpitPreset)}
            tabs={PRIMARY_PERIOD_OPTIONS.map((p) => ({ id: p.id, label: p.label }))}
          />
          <CraftSelect
            id="cockpit-extended-period"
            value={EXTENDED_PERIOD_OPTIONS.some((p) => p.id === preset) ? preset : ""}
            onChange={(v) => {
              if (v) selectPreset(v as CockpitPreset);
            }}
            className="w-44"
            options={[
              { value: "", label: "Rentang Panjang..." },
              ...EXTENDED_PERIOD_OPTIONS.map((p) => ({ value: p.id, label: p.label })),
            ]}
          />
          {preset === "custom" ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-36">
                <CraftDateInput
                  id="cockpit-date-from"
                  ariaLabel="Tanggal awal"
                  size="sm"
                  value={customFrom}
                  onChange={setCustomFrom}
                  allowClear={false}
                />
              </div>
              <span className="text-xs text-[var(--text-muted)]">s.d.</span>
              <div className="w-36">
                <CraftDateInput
                  id="cockpit-date-to"
                  ariaLabel="Tanggal akhir"
                  size="sm"
                  value={customTo}
                  onChange={setCustomTo}
                  allowClear={false}
                />
              </div>
              <button
                type="button"
                onClick={applyCustomRange}
                className="min-h-9 rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
              >
                Terapkan
              </button>
            </div>
          ) : null}
        </div>
        {customErr ? (
          <p className="text-xs font-medium text-[var(--danger-fg)]">{customErr}</p>
        ) : null}

        {hasCrossFilters ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)]/60 pt-2 text-[11px]">
            <span className="font-semibold text-[var(--text-muted)]">Filter Aktif:</span>
            {activeOutletName ? (
              <button type="button" onClick={() => setOutletId("")} className="inline-flex items-center gap-1 rounded-full bg-[var(--primary)]/12 px-2.5 py-0.5 font-semibold text-[var(--primary)]">
                Cabang: {activeOutletName} <X className="h-3 w-3" />
              </button>
            ) : null}
            {channel ? (
              <button type="button" onClick={() => setChannel(null)} className="inline-flex items-center gap-1 rounded-full bg-[var(--primary)]/12 px-2.5 py-0.5 font-semibold text-[var(--primary)]">
                Kanal: {CHANNEL_LABELS[channel] ?? channel} <X className="h-3 w-3" />
              </button>
            ) : null}
            {paymentMethodId ? (
              <button type="button" onClick={() => setPaymentMethodId(null)} className="inline-flex items-center gap-1 rounded-full bg-[var(--info-bg)] px-2.5 py-0.5 font-semibold text-[var(--info-fg)]">
                Bayar: {activePmName ?? "Metode"} <X className="h-3 w-3" />
              </button>
            ) : null}
            {orderStatus ? (
              <button type="button" onClick={() => setOrderStatus(null)} className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-bg)] px-2.5 py-0.5 font-semibold text-[var(--warning-fg)]">
                Status PO: {ORDER_STATUS_LABELS[orderStatus] ?? orderStatus} <X className="h-3 w-3" />
              </button>
            ) : null}
            {entryKind ? (
              <button type="button" onClick={() => setEntryKind(null)} className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-bg)] px-2.5 py-0.5 font-semibold text-[var(--warning-fg)]">
                Kas: {ENTRY_KIND_LABELS[entryKind] ?? entryKind} <X className="h-3 w-3" />
              </button>
            ) : null}
            {focusRange ? (
              <button type="button" onClick={() => setFocusRange(null)} className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 font-semibold text-[var(--text)]">
                Fokus: {formatDateId(focusRange.start)} <X className="h-3 w-3" />
              </button>
            ) : null}
            <button type="button" onClick={resetAllFilters} className="ml-auto font-semibold text-[var(--danger-fg)] hover:underline">
              Reset Filter
            </button>
          </div>
        ) : null}
      </SurfaceCard>

      {/* Alert Strip / Smart Empty-Day Hint */}
      {data.alerts_summary.critical > 0 || overdueTotal > 0 || awaitingVerif > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/45 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[var(--danger-fg)]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="font-semibold">Perhatian segera:</span>
            {data.alerts_summary.critical > 0 ? (
              <StatusBadge label={`${data.alerts_summary.critical} alert kritis`} tone="danger" />
            ) : null}
            {overdueTotal > 0 ? (
              <StatusBadge label={`${overdueTotal} PO lewat pickup`} tone="danger" />
            ) : null}
            {awaitingVerif > 0 ? (
              <StatusBadge label={`${awaitingVerif} PO tunggu verifikasi`} tone="warning" />
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => scrollToEl("cockpit-action-center")}
            className="font-bold text-[var(--danger-fg)] hover:underline"
          >
            Tinjau sekarang →
          </button>
        </div>
      ) : null}

      {isTodayEmpty && data.last_completed_order_hint ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--info)]/35 bg-[var(--info-bg)]/40 px-4 py-2.5 text-xs text-[var(--info-fg)]">
          <span>
            Belum ada order selesai hari ini. Transaksi terakhir:{" "}
            <strong className="font-mono">{data.last_completed_order_hint.order_no}</strong> pada{" "}
            {formatDateId(data.last_completed_order_hint.completed_date)} (
            <strong className="font-mono">{formatRpExact(data.last_completed_order_hint.total_amount)}</strong>).
          </span>
          <button type="button" onClick={() => selectPreset("30d")} className="font-bold hover:underline">
            Lihat 30 Hari →
          </button>
        </div>
      ) : null}

      <CockpitKpiRow
        data={data}
        onJumpOrders={(st) => {
          setDrillMode("orders");
          setOrderStatus(st ?? null);
          scrollToEl("cockpit-drilldown-table");
        }}
        onJumpCash={(ek) => {
          setDrillMode("cash_ledger");
          setEntryKind(ek ?? null);
          setDonutTab("cash");
          scrollToEl("cockpit-drilldown-table");
        }}
        onJumpAlerts={() => scrollToEl("cockpit-action-center")}
        onShowWaterfall={() => {
          setHeroMode("waterfall");
          scrollToEl("cockpit-hero-row");
        }}
      />

      <div id="cockpit-hero-row" className="grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <CockpitHeroChart
          data={data}
          mode={heroMode}
          onModeChange={setHeroMode}
          focusBucketStart={focusRange?.start ?? null}
          onSelectBucket={handleSelectBucket}
        />
        <CockpitBreakdownDonut
          data={data}
          tab={donutTab}
          onTabChange={setDonutTab}
          activeChannel={channel}
          activePaymentMethodId={paymentMethodId}
          activeEntryKind={entryKind}
          onSelectCashSegment={(ek) => {
            setEntryKind((prev) => (prev === ek ? null : ek));
            setDrillMode("cash_ledger");
            scrollToEl("cockpit-drilldown-table");
          }}
          onSelectChannel={(ch) => {
            setFocusRange(null);
            setChannel((prev) => (prev === ch ? null : ch));
          }}
          onSelectPaymentMethod={(pmId) => {
            setPaymentMethodId((prev) => (prev === pmId ? null : pmId));
            setDrillMode("payments");
            scrollToEl("cockpit-drilldown-table");
          }}
        />
      </div>

      <CockpitOperationalPulse
        data={data}
        selectedOutletId={outletId}
        onSelectOutlet={(id) => {
          setFocusRange(null);
          setOutletId(id);
        }}
        onSelectPoStatus={(st) => {
          setOrderStatus((prev) => (prev === st ? null : st));
          setDrillMode("orders");
          scrollToEl("cockpit-drilldown-table");
        }}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <CockpitTopSkusCard skus={data.top_skus} />
        <CockpitActionCenter alerts={data.urgent_alerts} summary={data.alerts_summary} />
      </div>

      <CockpitDrilldownTable
        auth={auth}
        mode={drillMode}
        onModeChange={setDrillMode}
        outletId={outletId}
        dateFrom={focusRange?.start ?? data.period.date_from}
        dateTo={focusRange?.end ?? data.period.date_to}
        channel={channel}
        paymentMethodId={paymentMethodId}
        orderStatus={orderStatus}
        entryKind={entryKind}
      />
    </div>
  );
}
