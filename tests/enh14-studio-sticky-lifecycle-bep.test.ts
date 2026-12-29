import { describe, expect, it } from "vitest";
import { defaultScenarioForm } from "../src/features/plans/plan-helpers";
import type { PlanSimulationOutputDto } from "../src/lib/product-studio-api";
import {
  bepDtoToForm,
  bepFormToDto,
  buildBepFormulaLines,
  buildStudioDirtySnapshot,
  computeEqualSharePct,
  defaultBepConfigState,
  evaluateStudioStepStates,
  formatIdrInputDisplay,
  parseIdrInputValue,
} from "../src/features/plans/studio-enh14-helpers";
import { shouldConstrainSidebarHeight } from "../src/features/plans/useSyncedSidebarHeight";

const simStub = {
  active_hpp_batch_high: "10075",
  active_hpp_unit_high: "10075",
} as PlanSimulationOutputDto;

describe("Enh-14 Product Studio UX, lifecycle, formatting, and BEP helpers", () => {
  it("formats and parses Indonesian thousand separators cleanly without losing decimals", () => {
    expect(formatIdrInputDisplay("8500000")).toBe("8.500.000");
    expect(formatIdrInputDisplay("234879")).toBe("234.879");
    expect(formatIdrInputDisplay("1250.5")).toBe("1.250,5");
    expect(parseIdrInputValue("8.500.000")).toBe("8500000");
    expect(parseIdrInputValue("1.250,75")).toBe("1250.75");
    expect(parseIdrInputValue("1.250,75", false)).toBe("125075");
  });

  it("prevents Step 4 from turning green before draft is saved (mode=create)", () => {
    const createStates = evaluateStudioStepStates({
      hasIdentity: true,
      hasLines: true,
      hasPrice: true,
      isHealthyMargin: true,
      isLaunched: false,
      canPromote: false,
      visitedOverhead: false,
    });
    expect(createStates.target).toBe("done");
    expect(createStates.lines).toBe("done");
    expect(createStates.overhead).toBe("needs_review");
    expect(createStates.ready).toBe("locked");

    const editReadyStates = evaluateStudioStepStates({
      hasIdentity: true,
      hasLines: true,
      hasPrice: true,
      isHealthyMargin: true,
      isLaunched: false,
      canPromote: true,
      visitedOverhead: true,
    });
    expect(editReadyStates.overhead).toBe("done");
    expect(editReadyStates.ready).toBe("done");
  });

  it("computes equal-share percentage from active DB product count", () => {
    expect(computeEqualSharePct(0)).toBe("100");
    expect(computeEqualSharePct(4)).toBe("25");
    expect(computeEqualSharePct(6)).toBe("16.67");
  });

  it("round-trips persistent BEP config with honest empty daily target default", () => {
    const def = defaultBepConfigState();
    expect(def.dailyTargetUnits).toBe("");
    const dto = bepFormToDto({
      ...def,
      daysPerMonth: "26",
      dailyTargetUnits: "5",
      paybackAfterFixedBep: true,
    });
    expect(dto.days_per_month).toBe(26);
    expect(dto.daily_target_units).toBe("5");
    expect(dto.payback_after_fixed_bep).toBe(true);
    const back = bepDtoToForm(dto);
    expect(back.daysPerMonth).toBe("26");
    expect(back.paybackAfterFixedBep).toBe(true);
  });

  it("detects dirty changes across BEP config and builds step-by-step live formulas", () => {
    const scen = defaultScenarioForm();
    const baseBep = defaultBepConfigState();
    const snapA = buildStudioDirtySnapshot({
      planCode: "RND-1",
      planName: "Kue",
      categoryId: "c1",
      outputUnitId: "u1",
      estPrepMinutes: "30",
      planNotes: "",
      scenario: scen,
      bepConfig: baseBep,
    });
    const snapB = buildStudioDirtySnapshot({
      planCode: "RND-1",
      planName: "Kue",
      categoryId: "c1",
      outputUnitId: "u1",
      estPrepMinutes: "30",
      planNotes: "",
      scenario: scen,
      bepConfig: { ...baseBep, daysPerMonth: "26" },
    });
    expect(snapA).not.toBe(snapB);

    const formulas = buildBepFormulaLines({
      simulation: simStub,
      sellingPriceUnit: 13711,
      monthlyFixedCost: "8500000",
      expenseSharePct: "20",
      capitalAmount: "27700000",
      capitalSharePct: "20",
      daysPerMonth: 26,
      paybackAfterFixedBep: true,
      bepData: {
        days_per_month_used: 26,
        payback_after_fixed_bep_used: true,
        batch_status: "OK",
        bep_batch_units: 1,
        batch_revenue_at_bep: "13711",
        contribution_margin_unit: "7211",
        allocated_monthly_fixed_cost: "1700000",
        monthly_ops_status: "OK",
        bep_monthly_units: 236,
        bep_monthly_daily_avg: "9.08",
        net_profit_unit_high: "3636",
        effective_capital: "5540000",
        payback_status: "OK",
        payback_units: 1760,
        estimated_payback_days: 59,
        estimated_payback_months: "2.27",
        required_units_per_day: 23,
      },
    });
    expect(formulas.layer1).toContain("1 unit");
    expect(formulas.layer2).toContain("26 hari");
    expect(formulas.layer3).toContain("+ BEP Ops (236) = 1760 unit");
  });

  it("constrains sidebar height only on desktop when sidebar is taller than left column", () => {
    expect(shouldConstrainSidebarHeight(true, 820, 1450)).toBe(true);
    expect(shouldConstrainSidebarHeight(true, 1800, 1450)).toBe(false);
    expect(shouldConstrainSidebarHeight(false, 820, 1450)).toBe(false);
    expect(shouldConstrainSidebarHeight(true, 0, 1450)).toBe(false);
    expect(shouldConstrainSidebarHeight(true, 1000, 1005)).toBe(false);
  });

  it("marks studio dirty when draft photo asset changes", () => {
    const base = {
      planCode: "RND-1",
      planName: "Kue",
      categoryId: "c1",
      outputUnitId: "u1",
      estPrepMinutes: "30",
      planNotes: "",
      scenario: defaultScenarioForm(),
      bepConfig: defaultBepConfigState(),
    };
    expect(buildStudioDirtySnapshot({ ...base, imageAssetId: null })).not.toBe(
      buildStudioDirtySnapshot({ ...base, imageAssetId: "img-uuid-1" }),
    );
  });
});
