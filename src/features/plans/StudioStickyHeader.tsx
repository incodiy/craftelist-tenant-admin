"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  ActionButton,
  ArrowLeft,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Save,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { formatRp } from "./plan-helpers";
import type { StudioStepStatusMap } from "./studio-enh14-helpers";

interface StudioStickyHeaderProps {
  mode: "create" | "edit";
  isFullscreen: boolean;
  scrollContainerRef: RefObject<HTMLElement | null>;
  title: string;
  statusLabel: string;
  statusTone: "neutral" | "info" | "success" | "warning";
  hppUnitLow: string | null;
  activeTab: string;
  lineCount: number;
  stepStates: StudioStepStatusMap;
  isDirty: boolean;
  isLaunched: boolean;
  isSaving: boolean;
  saveLabel: string;
  saveHint: string;
  canCompare: boolean;
  scenarioCount: number;
  canPromote: boolean;
  onToggleFullscreen: () => void;
  onSave: () => void;
  onOpenCompare: () => void;
  onOpenPromote: () => void;
  onSelectTab: (tab: "target" | "lines" | "overhead") => void;
  onStickyChange?: (stuck: boolean) => void;
  fullStepper: ReactNode;
}

const COMPACT_STEPS = [
  { id: "target" as const, num: "1", short: "Identitas" },
  { id: "lines" as const, num: "2", short: "Bahan" },
  { id: "overhead" as const, num: "3", short: "Overhead" },
  { id: "ready" as const, num: "4", short: "Rilis" },
];

/**
 * Full Product Studio header + 4-step bar kept in pure normal flow (zero negative
 * margins). Renders an out-of-flow `fixed` compact morphing command bar once scrolled
 * past the sentinel, tracking the content column width via `ResizeObserver`.
 */
export function StudioStickyHeader(props: StudioStickyHeaderProps) {
  const { isFullscreen, scrollContainerRef, onStickyChange } = props;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stepperWrapRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [barRect, setBarRect] = useState<{ left: number; width: number } | null>(null);

  // Measure the host column so the fixed morph bar aligns cleanly with the main area
  // (never overlaps the left navigation sidebar in normal mode or stretches awkwardly).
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

  // Reset sticky state immediately on fullscreen mode switch to prevent stale bars.
  useEffect(() => {
    setStuck(false);
    onStickyChange?.(false);
    if (isFullscreen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [isFullscreen, scrollContainerRef, onStickyChange]);

  useEffect(() => {
    const el = stepperWrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const root = isFullscreen ? scrollContainerRef.current : null;
    const topMargin = isFullscreen ? "0px" : "-56px";
    const obs = new IntersectionObserver(
      ([entry]) => {
        const nextStuck =
          !entry.isIntersecting && entry.boundingClientRect.bottom <= (isFullscreen ? 8 : 64);
        setStuck(nextStuck);
        onStickyChange?.(nextStuck);
      },
      { root, threshold: 0, rootMargin: `${topMargin} 0px 0px 0px` },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isFullscreen, scrollContainerRef, onStickyChange]);

  const mutedSavedCls =
    props.mode === "edit" && !props.isDirty && !props.isLaunched
      ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]"
      : "";

  const saveButton = (compact: boolean) => (
    <ActionButton
      type="button"
      variant={props.mode === "edit" && !props.isDirty ? "secondary" : "primary"}
      disabled={props.isSaving}
      title={props.saveHint}
      onClick={props.onSave}
      className={`${compact ? "min-h-8 px-3 text-[11px]" : "min-h-10"} gap-1.5 ${mutedSavedCls}`}
    >
      <Save className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
      <span>{props.saveLabel}</span>
      {props.isDirty && props.mode === "edit" ? (
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      ) : null}
    </ActionButton>
  );

  return (
    <div ref={wrapperRef} className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {!isFullscreen ? (
            <Link
              href="/catalog/plans"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Daftar Rencana Produk
            </Link>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
              {props.title}
            </h1>
            <StatusBadge label={props.statusLabel} tone={props.statusTone} dot />
            {props.isDirty ? (
              <StatusBadge label="Belum disimpan" tone="warning" dot />
            ) : null}
          </div>
          {props.mode === "create" ? (
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              {props.saveHint}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ActionButton
            type="button"
            variant="secondary"
            onClick={props.onToggleFullscreen}
            title={isFullscreen ? "Keluar layar penuh (Esc)" : "Perluas ke mode layar penuh"}
            className="min-h-10 gap-1.5"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
            <span className="hidden sm:inline">{isFullscreen ? "Keluar (Esc)" : "Layar Penuh"}</span>
          </ActionButton>
          {props.canCompare ? (
            <ActionButton type="button" variant="secondary" onClick={props.onOpenCompare} className="min-h-10">
              Bandingkan ({props.scenarioCount})
            </ActionButton>
          ) : null}
          {!props.isLaunched ? saveButton(false) : null}
          {props.canPromote ? (
            <ActionButton
              type="button"
              variant="secondary"
              onClick={props.onOpenPromote}
              className="min-h-10 border-[var(--success)]/50 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
            >
              Luncurkan ke Katalog
            </ActionButton>
          ) : null}
        </div>
      </header>

      <div ref={stepperWrapRef}>{props.fullStepper}</div>

      {stuck ? (
        <div
          role="region"
          aria-label="Bar ringkas Product Studio"
          style={{
            top: isFullscreen ? 8 : 64,
            left: barRect ? barRect.left : 16,
            width: barRect ? barRect.width : "calc(100% - 32px)",
          }}
          className="fixed z-30 transition-all duration-200 ease-out"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 shadow-xl backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2">
              <span className="max-w-[160px] truncate text-xs font-bold text-[var(--text)]">
                {props.title}
              </span>
              <StatusBadge label={props.statusLabel} tone={props.statusTone} />
            </div>

            <nav aria-label="Navigasi ringkas tahapan" className="flex items-center gap-1 overflow-x-auto">
              {COMPACT_STEPS.map((st) => {
                const state = props.stepStates[st.id];
                const isAct = st.id !== "ready" && props.activeTab === st.id;
                const disabled = st.id === "ready" && !props.canPromote;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => (st.id === "ready" ? props.onOpenPromote() : props.onSelectTab(st.id))}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition ${
                      isAct
                        ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]"
                        : state === "done"
                          ? "border-[var(--success)]/45 bg-[var(--success-bg)]/35 text-[var(--success-fg)]"
                          : state === "needs_review"
                            ? "border-[var(--warning)]/45 bg-[var(--warning-bg)]/35 text-[var(--warning-fg)]"
                            : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-[var(--text-muted)]"
                    } ${disabled ? "cursor-default opacity-60" : "cursor-pointer hover:border-[var(--primary)]/50"}`}
                  >
                    {state === "done" && !isAct ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="font-mono text-[10px]">{st.num}</span>
                    )}
                    <span className="hidden md:inline">{st.short}</span>
                    {st.id === "lines" ? (
                      <span className="rounded bg-[var(--surface)] px-1 font-mono text-[9.5px]">{props.lineCount}</span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-1.5">
              {props.hppUnitLow ? (
                <span className="hidden rounded-lg border border-[var(--primary)]/35 bg-[var(--primary)]/10 px-2 py-1 font-mono text-[10.5px] font-bold tabular-nums text-[var(--primary)] xl:inline-flex">
                  HPP {formatRp(props.hppUnitLow)}
                </span>
              ) : null}
              <button
                type="button"
                onClick={props.onToggleFullscreen}
                title={isFullscreen ? "Keluar layar penuh" : "Mode layar penuh"}
                aria-label={isFullscreen ? "Keluar layar penuh" : "Mode layar penuh"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 text-[var(--text)] hover:border-[var(--primary)]/50"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
              {!props.isLaunched ? saveButton(true) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
