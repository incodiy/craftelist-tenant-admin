"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  ActionButton,
  ArrowLeft,
  Maximize2,
  Minimize2,
  Save,
  StatusBadge,
} from "@craftelist/ui/primitives";

export interface CatalogStickyBarProps {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  badgeTone?: "neutral" | "info" | "success" | "warning" | "danger";
  isDirty?: boolean;
  isSaving?: boolean;
  canSave?: boolean;
  saveLabel?: string;
  formId?: string;
  onSaveClick?: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  scrollContainerRef?: RefObject<HTMLElement | null>;
  extraActions?: ReactNode;
  compactActions?: ReactNode;
}

/**
 * Reusable Morphing Sticky Command Bar with Fullscreen toggle (`Esc`) and unsaved badge,
 * matching Product Studio's `StudioStickyHeader` interaction pattern.
 */
export function CatalogStickyBar({
  backHref,
  backLabel,
  title,
  subtitle,
  badgeLabel,
  badgeTone = "neutral",
  isDirty = false,
  isSaving = false,
  canSave = true,
  saveLabel = "Simpan",
  formId,
  onSaveClick,
  isFullscreen,
  onToggleFullscreen,
  scrollContainerRef,
  extraActions,
  compactActions,
}: CatalogStickyBarProps) {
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
    if (isFullscreen && scrollContainerRef?.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [isFullscreen, scrollContainerRef]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const root = isFullscreen ? scrollContainerRef?.current ?? null : null;
    const topMargin = isFullscreen ? "0px" : "-56px";
    const obs = new IntersectionObserver(
      ([entry]) => {
        setStuck(!entry.isIntersecting && entry.boundingClientRect.bottom <= (isFullscreen ? 8 : 64));
      },
      { root, threshold: 0, rootMargin: `${topMargin} 0px 0px 0px` },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isFullscreen, scrollContainerRef]);

  const renderSaveBtn = (compact: boolean) => {
    if (!canSave) return null;
    return (
      <ActionButton
        type={formId ? "submit" : "button"}
        form={formId}
        disabled={isSaving}
        onClick={formId ? undefined : onSaveClick}
        className={`${compact ? "min-h-8 px-3 text-[11px]" : "min-h-10"} gap-1.5`}
      >
        <Save className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
        <span>{isSaving ? "Menyimpan..." : saveLabel}</span>
        {isDirty ? <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> : null}
      </ActionButton>
    );
  };

  return (
    <div ref={wrapperRef} className="space-y-1">
      <div ref={sentinelRef}>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {backLabel}
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
                {title}
              </h1>
              {badgeLabel ? <StatusBadge label={badgeLabel} tone={badgeTone} dot /> : null}
              {isDirty ? <StatusBadge label="Belum disimpan" tone="warning" dot /> : null}
            </div>
            {subtitle ? <p className="text-xs text-[var(--text-muted)]">{subtitle}</p> : null}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {extraActions}
            <ActionButton
              type="button"
              variant="secondary"
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Keluar layar penuh (Esc)" : "Mode layar penuh"}
              className="min-h-10 gap-1.5"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{isFullscreen ? "Keluar (Esc)" : "Layar Penuh"}</span>
            </ActionButton>
            {renderSaveBtn(false)}
          </div>
        </header>
      </div>

      {stuck ? (
        <div
          role="region"
          aria-label="Bar aksi ringkas"
          style={{
            top: isFullscreen ? 8 : 64,
            left: barRect ? barRect.left : 16,
            width: barRect ? barRect.width : "calc(100% - 32px)",
          }}
          className="fixed z-30 transition-all duration-200 ease-out"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 shadow-xl backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href={backHref}
                aria-label={backLabel}
                title={backLabel}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text-muted)] hover:text-[var(--primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <span className="max-w-[240px] truncate text-xs font-bold text-[var(--text)]">{title}</span>
              {badgeLabel ? <StatusBadge label={badgeLabel} tone={badgeTone} /> : null}
              {isDirty ? <StatusBadge label="Belum disimpan" tone="warning" dot /> : null}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {compactActions}
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? "Keluar layar penuh" : "Mode layar penuh"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 text-[var(--text)] hover:border-[var(--primary)]/50"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
              {renderSaveBtn(true)}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
