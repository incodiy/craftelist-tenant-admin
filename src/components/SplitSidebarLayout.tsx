"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GuideAutoCollapseContext } from "@craftelist/ui/primitives";

const GUIDE_EXPANDED_ESTIMATE_PX = 250;
const GUIDE_HYSTERESIS_PX = 40;

/**
 * Shared 2-column sticky layout matching `/inventory`: KPI StatCards and plain-language
 * ContextualGuideBanner remain pinned on the left while full-height CraftTable/content scrolls
 * on the right. Automatically collapses the guide when the right column is short, and expands
 * it when comfortable height exists — oscillation-free because the guide body AND its vertical
 * margins are excluded from the baseline measurement, with an 80px hysteresis band.
 */
export function SplitSidebarLayout({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  const sidebarRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const [canExpandGuide, setCanExpandGuide] = useState<boolean>(false);

  const recalc = useCallback(() => {
    const aside = sidebarRef.current;
    const content = contentRef.current;
    if (!aside || !content) return;

    const rightHeight = content.getBoundingClientRect().height;
    const guideBody = aside.querySelector<HTMLElement>("[data-guide-body]");
    let guideBodyOuter = 0;
    if (guideBody) {
      const style = window.getComputedStyle(guideBody);
      guideBodyOuter =
        guideBody.getBoundingClientRect().height +
        (parseFloat(style.marginTop) || 0) +
        (parseFloat(style.marginBottom) || 0);
    }
    const sidebarBaseHeight = Math.max(0, aside.scrollHeight - guideBodyOuter);

    setCanExpandGuide((prev) => {
      const threshold = prev
        ? sidebarBaseHeight + GUIDE_EXPANDED_ESTIMATE_PX - GUIDE_HYSTERESIS_PX
        : sidebarBaseHeight + GUIDE_EXPANDED_ESTIMATE_PX + GUIDE_HYSTERESIS_PX;
      const next = rightHeight >= threshold;
      return prev === next ? prev : next;
    });
  }, []);

  const scheduleRecalc = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      recalc();
    });
  }, [recalc]);

  useEffect(() => {
    recalc();
    const content = contentRef.current;
    const aside = sidebarRef.current;
    if (!content || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(scheduleRecalc);
    observer.observe(content);
    if (aside) observer.observe(aside);
    window.addEventListener("resize", scheduleRecalc);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", scheduleRecalc);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [recalc, scheduleRecalc]);

  return (
    <GuideAutoCollapseContext.Provider value={canExpandGuide}>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section ref={contentRef} className="min-w-0 space-y-4">
          {children}
        </section>
        <aside
          ref={sidebarRef}
          className="space-y-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-96px)] lg:self-start lg:overflow-y-auto lg:pl-1"
        >
          {sidebar}
        </aside>
      </div>
    </GuideAutoCollapseContext.Provider>
  );
}
