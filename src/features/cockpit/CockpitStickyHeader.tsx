"use client";

import {
  ActionButton,
  CraftDateInput,
  CraftSelect,
  CraftSlidingTabs,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  StatusBadge,
  SurfaceCard,
  X,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  ALL_PERIOD_LABELS,
  CHANNEL_LABELS,
  ENTRY_KIND_LABELS,
  EXTENDED_PERIOD_OPTIONS,
  formatDateId,
  formatRpCompact,
  formatTimeId,
  ORDER_STATUS_LABELS,
  PRIMARY_PERIOD_OPTIONS,
  type CockpitPreset,
} from "./cockpit-utils";

export interface CockpitStickyHeaderProps {
  asOfDate: string;
  dateFrom: string;
  dateTo: string;
  timezone?: string;
  todayRevenue: string;
  criticalAlerts: number;
  dataUpdatedAt: number;
  isFetching: boolean;
  isFullscreen: boolean;
  scrollContainerRef: RefObject<HTMLElement | null>;
  autoRefreshSec: number;
  preset: CockpitPreset;
  customFrom: string;
  customTo: string;
  customErr: string | null;
  activeOutletName?: string;
  channel: string | null;
  orderType: "PRE_ORDER" | "WALK_IN" | null;
  activePmName?: string;
  orderStatus: string | null;
  entryKind: string | null;
  focusRange: { start: string; end: string } | null;
  onSelectPreset: (p: CockpitPreset) => void;
  onCustomFromChange: (v: string) => void;
  onCustomToChange: (v: string) => void;
  onApplyCustom: () => void;
  onRefresh: () => void;
  onAutoRefreshChange: (sec: number) => void;
  onToggleFullscreen: () => void;
  onClearOutlet: () => void;
  onClearChannel: () => void;
  onClearOrderType: () => void;
  onClearPm: () => void;
  onClearOrderStatus: () => void;
  onClearEntryKind: () => void;
  onClearFocus: () => void;
  onResetAll: () => void;
  onJumpAlerts: () => void;
}

/**
 * Normal-flow command header + out-of-flow `fixed` 1-row compact morphing bar once scrolled,
 * aligned cleanly below TenantShell's `h-14` (56px) topbar via `ResizeObserver` & `IntersectionObserver`.
 */
export function CockpitStickyHeader(props: CockpitStickyHeaderProps) {
  const { isFullscreen, scrollContainerRef } = props;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [barRect, setBarRect] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const syncRect = () => {
      const el = wrapperRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setBarRect({ left: Math.round(r.left), width: Math.round(r.width) });
    };
    syncRect();
    const el = wrapperRef.current;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncRect) : null;
    if (ro && el) ro.observe(el);
    window.addEventListener("resize", syncRect);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", syncRect);
    };
  }, [isFullscreen]);

  useEffect(() => {
    setStuck(false);
    if (isFullscreen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [isFullscreen, scrollContainerRef]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const root = isFullscreen ? scrollContainerRef.current : null;
    const topMargin = isFullscreen ? "0px" : "-56px";
    const obs = new IntersectionObserver(
      ([entry]) => {
        const nextStuck =
          !entry.isIntersecting && entry.boundingClientRect.bottom <= (isFullscreen ? 8 : 64);
        setStuck(nextStuck);
      },
      { root, threshold: 0, rootMargin: `${topMargin} 0px 0px 0px` },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isFullscreen, scrollContainerRef]);

  const hasFilters = Boolean(
    props.activeOutletName ||
      props.channel ||
      props.orderType ||
      props.activePmName ||
      props.orderStatus ||
      props.entryKind ||
      props.focusRange,
  );
  const filterCount = [
    props.activeOutletName,
    props.channel,
    props.orderType,
    props.activePmName,
    props.orderStatus,
    props.entryKind,
    props.focusRange,
  ].filter(Boolean).length;

  return (
    <div ref={wrapperRef} className="w-full">
      <SurfaceCard className="space-y-3 border-[var(--border)]/90 bg-[var(--surface)]/95 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
                Owner Cockpit Lintas Outlet
              </h1>
              <StatusBadge label="Live DB" tone="success" />
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Per {formatDateId(props.asOfDate, props.timezone)} ({props.timezone ?? "lokal"}) · Rentang:{" "}
              <strong className="text-[var(--text)]">
                {formatDateId(props.dateFrom)} – {formatDateId(props.dateTo)}
              </strong>
              {props.dataUpdatedAt > 0
                ? ` · Diperbarui ${formatTimeId(props.dataUpdatedAt, props.timezone)}`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CraftSelect
              id="cockpit-auto-refresh"
              value={String(props.autoRefreshSec)}
              onChange={(v) => props.onAutoRefreshChange(Number(v) || 0)}
              className="w-36"
              options={[
                { value: "0", label: "Auto: Mati" },
                { value: "30", label: "Auto: 30 dtk" },
                { value: "60", label: "Auto: 60 dtk" },
              ]}
            />
            <ActionButton
              type="button"
              variant="secondary"
              onClick={props.onToggleFullscreen}
              className="min-h-10 gap-1.5 px-3 text-xs"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {isFullscreen ? "Keluar (Esc)" : "Layar Penuh"}
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={props.onRefresh}
              disabled={props.isFetching}
              className="min-h-10 gap-1.5 px-3 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${props.isFetching ? "animate-spin" : ""}`} />
              Segarkan
            </ActionButton>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CraftSlidingTabs
              ariaLabel="Preset Periode Cepat"
              activeId={PRIMARY_PERIOD_OPTIONS.some((p) => p.id === props.preset) ? props.preset : ""}
              onChange={(v) => props.onSelectPreset(v as CockpitPreset)}
              tabs={PRIMARY_PERIOD_OPTIONS.map((p) => ({ id: p.id, label: p.label }))}
            />
            <CraftSelect
              id="cockpit-extended-period"
              value={EXTENDED_PERIOD_OPTIONS.some((p) => p.id === props.preset) ? props.preset : ""}
              onChange={(v) => {
                if (v) props.onSelectPreset(v as CockpitPreset);
              }}
              className="w-44"
              options={[
                { value: "", label: "Rentang Panjang..." },
                ...EXTENDED_PERIOD_OPTIONS.map((p) => ({ value: p.id, label: p.label })),
              ]}
            />
            {props.preset === "custom" ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-36">
                  <CraftDateInput id="cockpit-date-from" ariaLabel="Tanggal awal" size="sm" value={props.customFrom} onChange={props.onCustomFromChange} allowClear={false} />
                </div>
                <span className="text-xs text-[var(--text-muted)]">s.d.</span>
                <div className="w-36">
                  <CraftDateInput id="cockpit-date-to" ariaLabel="Tanggal akhir" size="sm" value={props.customTo} onChange={props.onCustomToChange} allowClear={false} />
                </div>
                <ActionButton type="button" onClick={props.onApplyCustom} className="min-h-9 px-3 text-xs">
                  Terapkan
                </ActionButton>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <Link href="/pos" className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 font-semibold text-[var(--text)] transition hover:border-[var(--primary)]">
              <Plus className="h-3 w-3" /> POS
            </Link>
            <Link href="/catalog/plans/create" className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 font-semibold text-[var(--text)] transition hover:border-[var(--primary)]">
              <Plus className="h-3 w-3" /> Rencana R&amp;D
            </Link>
            <Link href="/inventory/purchases/create" className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 font-semibold text-[var(--text)] transition hover:border-[var(--primary)]">
              <Plus className="h-3 w-3" /> Beli Stok
            </Link>
            <Link href="/finance/ledger" className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 font-semibold text-[var(--text)] transition hover:border-[var(--primary)]">
              <Plus className="h-3 w-3" /> Catat Kas
            </Link>
            <Link href="/reports" className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 font-semibold text-[var(--primary)] transition hover:border-[var(--primary)]">
              <FileSpreadsheet className="h-3 w-3" /> Laporan
            </Link>
          </div>
        </div>

        {props.customErr ? <p className="text-xs font-medium text-[var(--danger-fg)]">{props.customErr}</p> : null}

        {hasFilters ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)]/60 pt-2 text-[11px]">
            <span className="font-semibold text-[var(--text-muted)]">Filter Aktif:</span>
            {props.activeOutletName ? (
              <button type="button" onClick={props.onClearOutlet} className="inline-flex items-center gap-1 rounded-full bg-[var(--primary)]/12 px-2.5 py-0.5 font-semibold text-[var(--primary)]">
                Cabang: {props.activeOutletName} <X className="h-3 w-3" />
              </button>
            ) : null}
            {props.channel ? (
              <button type="button" onClick={props.onClearChannel} className="inline-flex items-center gap-1 rounded-full bg-[var(--primary)]/12 px-2.5 py-0.5 font-semibold text-[var(--primary)]">
                Kanal: {CHANNEL_LABELS[props.channel] ?? props.channel} <X className="h-3 w-3" />
              </button>
            ) : null}
            {props.orderType ? (
              <button type="button" onClick={props.onClearOrderType} className="inline-flex items-center gap-1 rounded-full bg-[var(--info-bg)] px-2.5 py-0.5 font-semibold text-[var(--info-fg)]">
                Tipe: {props.orderType === "PRE_ORDER" ? "Pre-Order" : "Walk-In"} <X className="h-3 w-3" />
              </button>
            ) : null}
            {props.activePmName ? (
              <button type="button" onClick={props.onClearPm} className="inline-flex items-center gap-1 rounded-full bg-[var(--info-bg)] px-2.5 py-0.5 font-semibold text-[var(--info-fg)]">
                Bayar: {props.activePmName} <X className="h-3 w-3" />
              </button>
            ) : null}
            {props.orderStatus ? (
              <button type="button" onClick={props.onClearOrderStatus} className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-bg)] px-2.5 py-0.5 font-semibold text-[var(--warning-fg)]">
                Status: {ORDER_STATUS_LABELS[props.orderStatus] ?? props.orderStatus} <X className="h-3 w-3" />
              </button>
            ) : null}
            {props.entryKind ? (
              <button type="button" onClick={props.onClearEntryKind} className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-bg)] px-2.5 py-0.5 font-semibold text-[var(--warning-fg)]">
                Kas: {ENTRY_KIND_LABELS[props.entryKind] ?? props.entryKind} <X className="h-3 w-3" />
              </button>
            ) : null}
            {props.focusRange ? (
              <button type="button" onClick={props.onClearFocus} className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 font-semibold text-[var(--text)]">
                Fokus: {formatDateId(props.focusRange.start)} <X className="h-3 w-3" />
              </button>
            ) : null}
            <button type="button" onClick={props.onResetAll} className="ml-auto font-semibold text-[var(--danger-fg)] hover:underline">
              Reset Filter
            </button>
          </div>
        ) : null}
      </SurfaceCard>

      <div ref={sentinelRef} className="h-px w-full" aria-hidden="true" />

      {stuck && barRect ? (
        <div
          style={{ left: `${barRect.left}px`, width: `${barRect.width}px`, top: isFullscreen ? "0px" : "56px" }}
          className="fixed z-30 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 py-2 shadow-lg backdrop-blur-md transition-all duration-200"
        >
          <div className="flex min-w-0 items-center gap-2.5 text-xs">
            <span className="truncate font-bold text-[var(--text)]">Owner Cockpit</span>
            <span className="hidden rounded-full bg-[var(--surface-elevated)] px-2 py-0.5 font-medium text-[var(--text-muted)] sm:inline-flex">
              {ALL_PERIOD_LABELS[props.preset] ?? props.preset}
            </span>
            <span className="font-mono font-bold tabular-nums text-[var(--primary)]">
              Hari Ini {formatRpCompact(props.todayRevenue)}
            </span>
            {filterCount > 0 ? (
              <button type="button" onClick={props.onResetAll} className="rounded-full bg-[var(--info-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--info-fg)] hover:underline">
                {filterCount} filter · Reset
              </button>
            ) : null}
            {props.criticalAlerts > 0 ? (
              <button type="button" onClick={props.onJumpAlerts} className="rounded-full bg-[var(--danger-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--danger-fg)] hover:underline">
                {props.criticalAlerts} kritis
              </button>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ActionButton type="button" variant="secondary" onClick={props.onToggleFullscreen} className="min-h-8 gap-1 px-2.5 text-[11px]">
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isFullscreen ? "Keluar" : "TV Mode"}</span>
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={props.onRefresh} disabled={props.isFetching} className="min-h-8 gap-1 px-2.5 text-[11px]">
              <RefreshCw className={`h-3.5 w-3.5 ${props.isFetching ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </ActionButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
