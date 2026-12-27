import type { ReactNode } from "react";
import { SkeletonBlock } from "@craftelist/ui/primitives";

export interface StickyFormLayoutProps {
  /** Primary left column containing numbered SectionCards / tabs / tables. */
  children: ReactNode;
  /** Sticky right-hand status, summary, and save/action sidebar (340px canonical width). */
  sidebar: ReactNode;
  className?: string;
}

/**
 * Canonical 2-column layout with sticky 340px right sidebar offset cleanly
 * below the 56px (`h-14`) top header (`lg:top-20`). Matches `/settings/payment-gateway`.
 */
export function StickyFormLayout({ children, sidebar, className = "" }: StickyFormLayoutProps) {
  return (
    <div
      className={`grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] ${className}`.trim()}
    >
      <div className="min-w-0 space-y-5">{children}</div>
      <aside className="space-y-4 lg:sticky lg:top-20">{sidebar}</aside>
    </div>
  );
}

export function StickyFormSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <SkeletonBlock className="h-96 w-full rounded-2xl" />
      <SkeletonBlock className="h-80 w-full rounded-2xl" />
    </div>
  );
}
