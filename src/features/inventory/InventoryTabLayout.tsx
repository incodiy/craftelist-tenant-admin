"use client";

import type { ReactNode } from "react";

/**
 * Shared 2-column sticky layout for /inventory tabs so KPI summaries, filters,
 * and plain-language guides remain visible alongside full-height data tables.
 */
export function InventoryTabLayout({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[304px_minmax(0,1fr)]">
      <aside className="space-y-3 xl:sticky xl:top-[76px] xl:max-h-[calc(100vh-96px)] xl:self-start xl:overflow-y-auto xl:pr-1">
        {sidebar}
      </aside>
      <section className="min-w-0 space-y-4">{children}</section>
    </div>
  );
}
