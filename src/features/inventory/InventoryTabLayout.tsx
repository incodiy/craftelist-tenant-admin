"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GuideAutoCollapseContext } from "@craftelist/ui/primitives";

const GUIDE_EXPANDED_ESTIMATE_PX = 250;

/**
 * Shared 2-column sticky layout for /inventory tabs so KPI summaries, filters,
 * and plain-language guides remain visible alongside full-height data tables.
 * Automatically collapses ContextualGuideBanner when the right-hand table/content
 * is short, and opens it when there is comfortable vertical height — oscillation-free
 * because the guide body height is excluded from the sidebar baseline measurement.
 */
export function InventoryTabLayout({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  const sidebarRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const [canExpandGuide, setCanExpandGuide] = useState<boolean>(false);

  const recalc = useCallback(() => {
    const aside = sidebarRef.current;
    const content = contentRef.current;
    if (!aside || !content) return;

    const rightHeight = content.getBoundingClientRect().height;
    const guideBody = aside.querySelector<HTMLElement>("[data-guide-body]");
    const guideBodyHeight = guideBody ? guideBody.getBoundingClientRect().height : 0;
    const sidebarBaseHeight = Math.max(0, aside.scrollHeight - guideBodyHeight);

    const shouldExpand = rightHeight >= sidebarBaseHeight + GUIDE_EXPANDED_ESTIMATE_PX;
    setCanExpandGuide((prev) => (prev === shouldExpand ? prev : shouldExpand));
  }, []);

  useEffect(() => {
    recalc();
    const content = contentRef.current;
    const aside = sidebarRef.current;
    if (!content || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      recalc();
    });
    observer.observe(content);
    if (aside) observer.observe(aside);
    window.addEventListener("resize", recalc);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", recalc);
    };
  }, [recalc]);

  return (
    <GuideAutoCollapseContext.Provider value={canExpandGuide}>
      <div className="grid gap-5 xl:grid-cols-[304px_minmax(0,1fr)]">
        <aside
          ref={sidebarRef}
          className="space-y-3 xl:sticky xl:top-[76px] xl:max-h-[calc(100vh-96px)] xl:self-start xl:overflow-y-auto xl:pr-1"
        >
          {sidebar}
        </aside>
        <section ref={contentRef} className="min-w-0 space-y-4">
          {children}
        </section>
      </div>
    </GuideAutoCollapseContext.Provider>
  );
}
