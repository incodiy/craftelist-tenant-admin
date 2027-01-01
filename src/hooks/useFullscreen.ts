"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UseFullscreenOptions {
  /** Exit native fullscreen when this component unmounts (default: false so fullscreen persists across route navigation). */
  exitOnUnmount?: boolean;
  /** Track native `document.fullscreenElement` only without CSS fallback state. */
  nativeOnly?: boolean;
}

/**
 * Pure helper: reports whether a document currently has an active native fullscreen element.
 */
export function isDocumentFullscreen(
  doc?: Pick<Document, "fullscreenElement"> | null,
): boolean {
  return Boolean(doc?.fullscreenElement);
}

/**
 * Pure helper: resolves whether `Escape` should manually close a CSS fallback overlay.
 * When native fullscreen is active, the browser handles `Escape` and emits `fullscreenchange`.
 */
export function shouldHandleFullscreenEscape(params: {
  key: string;
  defaultPrevented: boolean;
  isFullscreen: boolean;
  hasNativeFullscreen: boolean;
}): boolean {
  return (
    params.key === "Escape" &&
    !params.defaultPrevented &&
    params.isFullscreen &&
    !params.hasNativeFullscreen
  );
}

/**
 * Pure helper: computes the next React fullscreen state after a `fullscreenchange` event.
 */
export function nextFullscreenStateOnChange(params: {
  nativeActive: boolean;
  currentActive: boolean;
  nativeOnly: boolean;
}): boolean {
  if (params.nativeOnly) return params.nativeActive;
  if (!params.nativeActive && params.currentActive) return false;
  if (params.nativeActive && !params.currentActive) return true;
  return params.currentActive;
}

/**
 * Real browser Fullscreen API hook (`document.documentElement.requestFullscreen`) with
 * graceful CSS-overlay fallback when native fullscreen is unavailable or rejected,
 * centralized `Escape` / `fullscreenchange` sync, and clean exit on route unmount.
 */
export function useFullscreen(options: UseFullscreenOptions = {}) {
  const { exitOnUnmount = false, nativeOnly = false } = options;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const activeRef = useRef(false);

  const setActive = useCallback((next: boolean) => {
    activeRef.current = next;
    setIsFullscreen(next);
  }, []);

  const enterFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (!nativeOnly) setActive(true);
    const root = document.documentElement;
    if (!isDocumentFullscreen(document) && typeof root.requestFullscreen === "function") {
      void root.requestFullscreen().catch(() => {
        if (nativeOnly) setActive(false);
      });
    } else if (nativeOnly && isDocumentFullscreen(document)) {
      setActive(true);
    }
  }, [nativeOnly, setActive]);

  const exitFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    setActive(false);
    if (isDocumentFullscreen(document) && typeof document.exitFullscreen === "function") {
      void document.exitFullscreen().catch(() => {});
    }
  }, [setActive]);

  const toggleFullscreen = useCallback(() => {
    if (activeRef.current || (typeof document !== "undefined" && isDocumentFullscreen(document))) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen]);

  useEffect(() => {
    if (typeof document === "undefined") return;

    // Sync immediately on mount so route transitions preserve active native fullscreen.
    if (isDocumentFullscreen(document) && !activeRef.current) {
      setActive(true);
    }

    const onFsChange = () => {
      const next = nextFullscreenStateOnChange({
        nativeActive: isDocumentFullscreen(document),
        currentActive: activeRef.current,
        nativeOnly,
      });
      if (next !== activeRef.current) {
        setActive(next);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !nativeOnly &&
        shouldHandleFullscreenEscape({
          key: e.key,
          defaultPrevented: e.defaultPrevented,
          isFullscreen: activeRef.current,
          hasNativeFullscreen: isDocumentFullscreen(document),
        })
      ) {
        exitFullscreen();
      }
    };

    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [exitFullscreen, nativeOnly, setActive]);

  useEffect(() => {
    return () => {
      if (
        exitOnUnmount &&
        typeof document !== "undefined" &&
        isDocumentFullscreen(document) &&
        typeof document.exitFullscreen === "function"
      ) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [exitOnUnmount]);

  return { isFullscreen, enterFullscreen, exitFullscreen, toggleFullscreen };
}
