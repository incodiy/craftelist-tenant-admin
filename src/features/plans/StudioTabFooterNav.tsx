"use client";

import { ActionButton, ArrowLeft, ArrowRight } from "@craftelist/ui/primitives";

interface StudioTabFooterNavProps {
  prevLabel?: string;
  onPrev?: () => void;
  nextLabel: string;
  onNext: () => void;
  nextTone?: "primary" | "secondary" | "success";
  nextDisabled?: boolean;
  hint?: string;
}

/**
 * Progressive bottom footer navigation bar placed beneath every Product Studio tab card
 * so users naturally flow through Step 1 -> Step 2 -> Step 3 -> Save/Launch.
 */
export function StudioTabFooterNav({
  prevLabel,
  onPrev,
  nextLabel,
  onNext,
  nextTone = "primary",
  nextDisabled = false,
  hint,
}: StudioTabFooterNavProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div>
        {prevLabel && onPrev ? (
          <ActionButton type="button" variant="secondary" onClick={onPrev} className="min-h-9 gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {prevLabel}
          </ActionButton>
        ) : hint ? (
          <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>
        ) : null}
      </div>

      <ActionButton
        type="button"
        variant={nextTone === "secondary" ? "secondary" : "primary"}
        disabled={nextDisabled}
        onClick={onNext}
        className={`min-h-9 gap-1.5 text-xs ${
          nextTone === "success"
            ? "border border-[var(--success)]/50 bg-[var(--success-bg)]/80 text-[var(--success-fg)] hover:bg-[var(--success-bg)]"
            : ""
        }`}
      >
        <span>{nextLabel}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </ActionButton>
    </div>
  );
}
