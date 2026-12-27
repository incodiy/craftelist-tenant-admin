"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { StatusBadge } from "@craftelist/ui/primitives";

export interface ModuleSubNavItem {
  href: string;
  label: string;
  hint: string;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  badge?: { label: string; tone: "neutral" | "info" | "success" | "warning" };
  exact?: boolean;
}

const GRID_CLASS_BY_COUNT: Record<number, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
};

/**
 * Reusable card-tab sub-navigation shared across module parent groups (`ADR-023`).
 * Keeps consistent active ring styling, accessible `aria-current="page"`, and optional
 * entitlement badges (`Arsip`, `FULL`, etc.) without duplicating markup per module.
 */
export function ModuleSubNav({
  items,
  ariaLabel,
  className = "",
}: {
  items: readonly ModuleSubNavItem[];
  ariaLabel: string;
  className?: string;
}) {
  const pathname = usePathname() ?? "";
  const gridCols = GRID_CLASS_BY_COUNT[items.length] ?? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";

  return (
    <nav aria-label={ariaLabel} className={`grid gap-2 ${gridCols} ${className}`.trim()}>
      {items.map(({ href, label, hint, Icon, badge, exact }) => {
        const active = exact
          ? pathname === href
          : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`group flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 transition ${
              active
                ? "border-[var(--primary)] bg-[var(--primary)]/10 shadow-sm"
                : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]/60"
            }`}
          >
            <span
              className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
                active
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "bg-[var(--surface-elevated)] text-[var(--text-muted)] group-hover:text-[var(--primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-bold text-[var(--text)]">{label}</p>
                {badge ? <StatusBadge label={badge.label} tone={badge.tone} /> : null}
              </div>
              <p className="truncate text-[10px] text-[var(--text-muted)]">{hint}</p>
            </div>
          </Link>
        );
      })}
    </nav>
  );
}
