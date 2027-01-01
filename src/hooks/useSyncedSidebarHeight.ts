"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Pure decision helper: constrains the right sidebar height to the left column
 * ONLY on desktop (`>= 1024px`) when the sidebar's natural content is taller.
 */
export function shouldConstrainSidebarHeight(
  isDesktop: boolean,
  leftHeight: number,
  sidebarNaturalHeight: number,
): boolean {
  return isDesktop && leftHeight > 0 && sidebarNaturalHeight > leftHeight + 8;
}

/**
 * Dynamically matches the right sidebar `max-height` (with internal scroll) to the
 * left form column height whenever the sidebar is taller, and removes scrolling
 * automatically when the left column is taller.
 */
export function useSyncedSidebarHeight(recheckKey?: string) {
  const leftRef = useRef<HTMLDivElement | null>(null);
  const asideContentRef = useRef<HTMLDivElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [dims, setDims] = useState<{ left: number; side: number }>({ left: 0, side: 0 });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    const leftEl = leftRef.current;
    const sideEl = asideContentRef.current;
    if (!leftEl && !sideEl) return;

    const measure = () => {
      const nextLeft = Math.round(leftEl?.getBoundingClientRect().height ?? 0);
      const nextSide = Math.round(sideEl?.scrollHeight ?? 0);
      setDims((prev) =>
        Math.abs(prev.left - nextLeft) < 2 && Math.abs(prev.side - nextSide) < 2
          ? prev
          : { left: nextLeft, side: nextSide },
      );
    };

    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && leftEl) ro.observe(leftEl);
    if (ro && sideEl) ro.observe(sideEl);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [isDesktop, recheckKey]);

  const constrained = shouldConstrainSidebarHeight(isDesktop, dims.left, dims.side);
  const asideStyle: CSSProperties | undefined = constrained
    ? { maxHeight: `${dims.left}px` }
    : undefined;
  const asideScrollCls = constrained ? "overflow-y-auto pr-1 [scrollbar-width:thin]" : "";

  return { leftRef, asideContentRef, asideStyle, asideScrollCls, isSidebarConstrained: constrained };
}
