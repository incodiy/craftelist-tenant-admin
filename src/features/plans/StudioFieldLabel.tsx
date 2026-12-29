"use client";

import { InfoTooltip } from "@craftelist/ui/primitives";
import type { ReactNode } from "react";

interface StudioFieldLabelProps {
  label: string;
  required?: boolean;
  guide?: { title: string; body: string };
  rightSlot?: ReactNode;
  htmlFor?: string;
  align?: "left" | "center" | "right";
}

/**
 * DRY reusable label for Product Studio inputs featuring an accessible portal `InfoTooltip`
 * explaining purpose, units, formula, and cross-field impact.
 */
export function StudioFieldLabel({
  label,
  required = false,
  guide,
  rightSlot,
  htmlFor,
  align = "left",
}: StudioFieldLabelProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <label htmlFor={htmlFor} className="truncate text-xs font-semibold text-[var(--text)]">
          {label}
          {required ? <span className="ml-0.5 text-[var(--danger-fg)]">*</span> : null}
        </label>
        {guide ? (
          <InfoTooltip
            align={align}
            title={guide.title}
            content={<p className="text-[11px] leading-relaxed">{guide.body}</p>}
            widthClass="w-80"
          />
        ) : null}
      </div>
      {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
    </div>
  );
}
