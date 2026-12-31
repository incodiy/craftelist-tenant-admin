import { describe, expect, it } from "vitest";
import {
  buildPoQuotaTableChips,
  CALENDAR_RANGE_OPTIONS,
  computeBulkPreview,
  formatQuotaCapacityLabel,
  formatWeekdayList,
  getCalendarDayBadge,
  getCalendarDayUtilizationPct,
  type PoQuotaRowItem,
} from "../src/features/orders/poQuotaUtils";
import type { PoQuotaCalendarDay } from "../src/lib/f5-api";

const baseDay: PoQuotaCalendarDay = {
  quota_id: null,
  date: "2027-01-05",
  weekday: 2,
  status: "AVAILABLE",
  is_override: false,
  is_closed: false,
  is_unlimited: false,
  is_recurring_closed: false,
  closed_by_holiday: false,
  holiday_name: null,
  holiday_is_national: null,
  quota_limit: 40,
  quota_reserved: 2,
  quota_confirmed: 6,
  quota_available: 32,
  actual_reserved: 2,
  actual_confirmed: 6,
  has_drift: false,
};

describe("PO Quotas Enh-18 Utils", () => {
  it("formats explicit unlimited, zero-closed, and normal capacities without magic 0", () => {
    expect(formatQuotaCapacityLabel(0, true, false)).toBe("∞ Tanpa Batas");
    expect(formatQuotaCapacityLabel(0, false, false)).toBe("0 (Tutup)");
    expect(formatQuotaCapacityLabel(40, false, true)).toBe("Libur");
    expect(formatQuotaCapacityLabel(40, false, false)).toBe("40 unit");
  });

  it("evaluates badges and utilization percentages accurately", () => {
    expect(getCalendarDayBadge(baseDay).label).toBe("Tersedia");
    expect(getCalendarDayUtilizationPct(baseDay)).toBe(20);
    expect(getCalendarDayBadge({ ...baseDay, is_unlimited: true }).label).toBe("∞ Bebas");
    expect(getCalendarDayBadge({ ...baseDay, is_closed: true, closed_by_holiday: true }).label).toBe("Auto Libur");
    expect(getCalendarDayBadge({ ...baseDay, is_closed: true, is_recurring_closed: true }).label).toBe("Tutup Rutin");
    expect(getCalendarDayBadge({ ...baseDay, quota_limit: 0, quota_available: 0 }).label).toBe("Penuh");
    expect(getCalendarDayBadge({ ...baseDay, quota_reserved: 20, quota_confirmed: 10, quota_available: 10 }).label).toBe("Hampir Penuh");
  });

  it("computes bulk generator preview and weekday formatting accurately", () => {
    // 2027-01-04 (Mon) .. 2027-01-10 (Sun), skip Mon (1) & Sun (7)
    expect(computeBulkPreview("2027-01-04", "2027-01-10", [1, 7])).toEqual({
      totalDays: 7,
      openDays: 5,
      skipDays: 2,
    });
    expect(formatWeekdayList([7, 1])).toBe("Sen, Min");
    expect(formatWeekdayList([])).toBe("Tidak ada");
  });

  it("exposes 7, 14, 30, and 60 day calendar range options", () => {
    expect([...CALENDAR_RANGE_OPTIONS]).toEqual([7, 14, 30, 60]);
  });

  it("builds human-friendly status filter chips for override table", () => {
    const rows = [
      { id: "1", quota_limit: 40, quota_reserved: 0, quota_confirmed: 5, quota_available: 35, is_closed: false, is_unlimited: false },
      { id: "2", quota_limit: 0, quota_reserved: 0, quota_confirmed: 0, quota_available: 0, is_closed: true, is_unlimited: false },
      { id: "3", quota_limit: 0, quota_reserved: 2, quota_confirmed: 0, quota_available: 0, is_closed: false, is_unlimited: true },
    ] as unknown as PoQuotaRowItem[];
    const chips = buildPoQuotaTableChips(rows);
    expect(chips.map((c) => [c.id, c.label_id, c.count])).toEqual([
      ["__all__", "Semua", 3],
      ["open", "Tersedia", 1],
      ["unlimited", "Tanpa Batas", 1],
      ["closed", "Libur / Tutup", 1],
      ["has_orders", "Ada Pesanan", 2],
    ]);
  });
});
