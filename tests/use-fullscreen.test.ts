import { describe, expect, it } from "vitest";
import {
  isDocumentFullscreen,
  nextFullscreenStateOnChange,
  shouldHandleFullscreenEscape,
} from "../src/hooks/useFullscreen";

describe("useFullscreen pure helpers", () => {
  it("detects native fullscreen document state accurately", () => {
    expect(isDocumentFullscreen(null)).toBe(false);
    expect(isDocumentFullscreen({ fullscreenElement: null })).toBe(false);
    expect(isDocumentFullscreen({ fullscreenElement: {} as Element })).toBe(true);
  });

  it("handles Escape only for non-prevented fallback CSS overlays", () => {
    expect(
      shouldHandleFullscreenEscape({
        key: "Escape",
        defaultPrevented: false,
        isFullscreen: true,
        hasNativeFullscreen: false,
      }),
    ).toBe(true);

    expect(
      shouldHandleFullscreenEscape({
        key: "Escape",
        defaultPrevented: false,
        isFullscreen: true,
        hasNativeFullscreen: true,
      }),
    ).toBe(false);

    expect(
      shouldHandleFullscreenEscape({
        key: "Escape",
        defaultPrevented: true,
        isFullscreen: true,
        hasNativeFullscreen: false,
      }),
    ).toBe(false);

    expect(
      shouldHandleFullscreenEscape({
        key: "Enter",
        defaultPrevented: false,
        isFullscreen: true,
        hasNativeFullscreen: false,
      }),
    ).toBe(false);

    expect(
      shouldHandleFullscreenEscape({
        key: "Escape",
        defaultPrevented: false,
        isFullscreen: false,
        hasNativeFullscreen: false,
      }),
    ).toBe(false);
  });

  it("syncs fullscreen state cleanly on fullscreenchange", () => {
    expect(
      nextFullscreenStateOnChange({ nativeActive: false, currentActive: true, nativeOnly: false }),
    ).toBe(false);
    expect(
      nextFullscreenStateOnChange({ nativeActive: true, currentActive: false, nativeOnly: false }),
    ).toBe(true);
    expect(
      nextFullscreenStateOnChange({ nativeActive: false, currentActive: true, nativeOnly: true }),
    ).toBe(false);
    expect(
      nextFullscreenStateOnChange({ nativeActive: true, currentActive: false, nativeOnly: true }),
    ).toBe(true);
  });
});
