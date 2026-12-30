"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { fetchOwnerCockpit, type RevenueSeriesPoint } from "@/lib/cockpit-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { CockpitActionCenter } from "./CockpitActionCenter";
import { CockpitBreakdownDonut, type DonutTabMode } from "./CockpitBreakdownDonut";
import { CockpitDrilldownTable, type DrilldownMode } from "./CockpitDrilldownTable";
import { CockpitEnterprisePulse } from "./CockpitEnterprisePulse";
import { CockpitHeroChart, type HeroChartMode } from "./CockpitHeroChart";
import { CockpitKpiRow } from "./CockpitKpiRow";
import { CockpitOperationalPulse } from "./CockpitOperationalPulse";
import { CockpitStickyHeader } from "./CockpitStickyHeader";
import { CockpitTopSkusCard } from "./CockpitTopSkusCard";
import { OperationalPulseDashboard } from "./OperationalPulseDashboard";
import {
  ALL_PERIOD_LABELS,
  formatDateId,
  formatRpExact,
  getTenantTodayIso,
  validateCustomRange,
  type CockpitPreset,
} from "./cockpit-utils";

export function OwnerCockpitDashboard() {
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const todayIso = getTenantTodayIso();
  const { activeOutletId, setActiveOutlet } = useActiveOutlet();
  const outletId = activeOutletId ?? "";
  const setOutletId = (id: string) => setActiveOutlet(id || null);

  const [preset, setPreset] = useState<CockpitPreset>("30d");
  const [customFrom, setCustomFrom] = useState(todayIso);
  const [customTo, setCustomTo] = useState(todayIso);
  const [appliedCustom, setAppliedCustom] = useState<{ from: string; to: string } | null>(null);
  const [customErr, setCustomErr] = useState<string | null>(null);

  const [heroMode, setHeroMode] = useState<HeroChartMode>("trend");
  const [donutTab, setDonutTab] = useState<DonutTabMode>("cash");
  const [drillMode, setDrillMode] = useState<DrilldownMode>("orders");
  const [autoRefreshSec, setAutoRefreshSec] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [forceRefreshTick, setForceRefreshTick] = useState(0);

  const [channel, setChannel] = useState<string | null>(null);
  const [orderType, setOrderType] = useState<"PRE_ORDER" | "WALK_IN" | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [entryKind, setEntryKind] = useState<string | null>(null);
  const [focusRange, setFocusRange] = useState<{ start: string; end: string } | null>(null);

  const hydratedRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const p = sp.get("preset") as CockpitPreset | null;
    const oid = sp.get("outlet_id");
    const ch = sp.get("channel");
    const f = sp.get("from");
    const t = sp.get("to");
    if (oid) setActiveOutlet(oid);
    if (ch) setChannel(ch);
    if (p && p in ALL_PERIOD_LABELS) {
      setPreset(p);
      if (p === "custom" && f && t && !validateCustomRange(f, t)) {
        setCustomFrom(f);
        setCustomTo(t);
        setAppliedCustom({ from: f, to: t });
      }
    }
    hydratedRef.current = true;
  }, [setActiveOutlet]);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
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

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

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
      forceRefreshTick,
    ],
    queryFn: () =>
      fetchOwnerCockpit(auth, {
        outletId: outletId || undefined,
        preset,
        dateFrom: preset === "custom" ? appliedCustom?.from : undefined,
        dateTo: preset === "custom" ? appliedCustom?.to : undefined,
        channel: channel ?? undefined,
        refresh: forceRefreshTick > 0,
      }),
    placeholderData: keepPreviousData,
    refetchInterval: autoRefreshSec > 0 ? autoRefreshSec * 1000 : false,
    enabled: Boolean(
      accessToken && activeTenantId && isOwner && (preset !== "custom" || Boolean(appliedCustom)),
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
    setOrderType(null);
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
    setOrderType(null);
    setDrillMode("orders");
    scrollToEl("cockpit-drilldown-table");
  };

  if (query.isLoading && !query.data) return <SkeletonBlock className="h-[520px] w-full" />;
  if (query.isError && !query.data) {
    return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  }

  const data = query.data?.data;
  if (!data) return null;

  const activeOutletName = data.outlets.find((o) => o.outlet_id === outletId)?.outlet_name;
  const activePmName = data.payment_method_mix.find((p) => p.payment_method_id === paymentMethodId)?.name;
  const overdueTotal = data.po_pipeline.reduce((a, s) => a + s.overdue_pickup_count, 0);
  const awaitingVerif =
    data.po_pipeline.find((s) => s.status === "AWAITING_VERIFICATION")?.orders_count ?? 0;
  const isTodayEmpty =
    data.period.preset === "today" &&
    Number(data.today_revenue) === 0 &&
    Boolean(data.last_completed_order_hint);

  return (
    <div
      ref={scrollContainerRef}
      className={
        isFullscreen
          ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6"
          : "w-full"
      }
    >
      <div className="flex flex-col gap-4">
        <CockpitStickyHeader
          asOfDate={data.as_of_date}
          dateFrom={data.period.date_from}
          dateTo={data.period.date_to}
          timezone={data.timezone}
          todayRevenue={data.today_revenue}
          criticalAlerts={data.alerts_summary.critical}
          dataUpdatedAt={query.dataUpdatedAt}
          isFetching={query.isFetching}
          isFullscreen={isFullscreen}
          scrollContainerRef={scrollContainerRef}
          autoRefreshSec={autoRefreshSec}
          preset={preset}
          customFrom={customFrom}
          customTo={customTo}
          customErr={customErr}
          activeOutletName={activeOutletName}
          channel={channel}
          orderType={orderType}
          activePmName={activePmName}
          orderStatus={orderStatus}
          entryKind={entryKind}
          focusRange={focusRange}
          onSelectPreset={selectPreset}
          onCustomFromChange={setCustomFrom}
          onCustomToChange={setCustomTo}
          onApplyCustom={applyCustomRange}
          onRefresh={() => setForceRefreshTick((t) => t + 1)}
          onAutoRefreshChange={setAutoRefreshSec}
          onToggleFullscreen={() => setIsFullscreen((v) => !v)}
          onClearOutlet={() => setOutletId("")}
          onClearChannel={() => setChannel(null)}
          onClearOrderType={() => setOrderType(null)}
          onClearPm={() => setPaymentMethodId(null)}
          onClearOrderStatus={() => setOrderStatus(null)}
          onClearEntryKind={() => setEntryKind(null)}
          onClearFocus={() => setFocusRange(null)}
          onResetAll={resetAllFilters}
          onJumpAlerts={() => scrollToEl("cockpit-action-center")}
        />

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
            <button type="button" onClick={() => scrollToEl("cockpit-action-center")} className="font-bold text-[var(--danger-fg)] hover:underline">
              Tinjau sekarang →
            </button>
          </div>
        ) : null}

        {isTodayEmpty && data.last_completed_order_hint ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--info)]/35 bg-[var(--info-bg)]/40 px-4 py-2.5 text-xs text-[var(--info-fg)]">
            <span>
              Belum ada order selesai hari ini. Transaksi terakhir:{" "}
              <strong className="font-mono">{data.last_completed_order_hint.order_no}</strong> pada{" "}
              {formatDateId(data.last_completed_order_hint.completed_date, data.timezone)} (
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
            setOrderType(st ? "PRE_ORDER" : null);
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

        <CockpitEnterprisePulse
          pulse={data.enterprise_pulse}
          forecast={data.cashflow_forecast_30d}
        />

        <CockpitOperationalPulse
          data={data}
          selectedOutletId={outletId}
          onSelectOutlet={(id) => {
            setFocusRange(null);
            setOutletId(id);
          }}
          onSelectPoStatus={(st) => {
            setOrderType((prev) => (orderStatus === st && prev === "PRE_ORDER" ? null : "PRE_ORDER"));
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
          orderType={orderType}
          paymentMethodId={paymentMethodId}
          orderStatus={orderStatus}
          entryKind={entryKind}
        />
      </div>
    </div>
  );
}
