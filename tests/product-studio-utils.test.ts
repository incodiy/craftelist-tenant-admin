import { describe, expect, it } from "vitest";
import { findBreadcrumb, isNavHrefActive } from "../src/components/tenant-nav";
import {
  buildConceptNotesDraft,
  computeDeltaBadge,
  defaultScenarioForm,
  formatMinutesLabel,
  formatPct,
  formatQty,
  formatRp,
  formToScenarioPatch,
  formToSimulatePayload,
  getScenarioValidationError,
  makeEmptyLine,
  sanitizeDecimalInput,
  sanitizeIntInput,
  sanitizePercentInput,
  STUDIO_FIELD_GUIDES,
} from "../src/features/plans/plan-helpers";

describe("product studio plan-helpers", () => {
  it("formats IDR, percentage, quantity, and minutes cleanly", () => {
    expect(formatRp("35027")).toMatch(/35\.027/);
    expect(formatRp("invalid")).toBe("Rp 0");
    expect(formatPct("36.5")).toBe("36.5%");
    expect(formatPct(null)).toBe("0.0%");
    expect(formatQty("2.0000")).toBe("2");
    expect(formatQty("12.5000")).toBe("12,5");
    expect(formatMinutesLabel("0")).toBe("Belum diisi");
    expect(formatMinutesLabel("120")).toBe("2 jam");
    expect(formatMinutesLabel("95")).toBe("1 jam 35 mnt");
  });

  it("computes honest delta indicator badges on price/HPP change", () => {
    expect(computeDeltaBadge(17250, null)).toBeNull();
    expect(computeDeltaBadge(17250, 17250)).toBeNull();
    const up = computeDeltaBadge(17250, 16875);
    expect(up?.tone).toBe("danger");
    expect(up?.label).toMatch(/^\↑ \+Rp 375$/);
    const down = computeDeltaBadge(15930, 16875);
    expect(down?.tone).toBe("success");
    expect(down?.label).toMatch(/^\↓ -Rp 945$/);
  });

  it("exposes Indonesian field guides for all studio inputs", () => {
    for (const key of [
      "code",
      "category",
      "outputUnit",
      "multiplier",
      "yield",
      "bakeLoss",
      "qty",
      "overridePrice",
      "isPackaging",
      "scalesWithYield",
      "labor",
      "ops",
      "risk",
      "benchmarkMargin",
    ]) {
      expect(STUDIO_FIELD_GUIDES[key]?.body.length).toBeGreaterThan(20);
    }
  });

  it("builds concept notes draft solely from filled identity fields", () => {
    expect(
      buildConceptNotesDraft({ name: "", code: "", categoryName: "", unitLabel: "", fulfillmentMode: "HYBRID" }),
    ).toBe("");
    expect(
      buildConceptNotesDraft({
        name: "Brownies Fudge",
        code: "RND-BFP-01",
        categoryName: "Cake & Kue",
        unitLabel: "Pieces (pcs)",
        fulfillmentMode: "HYBRID",
      }),
    ).toBe(
      "Rencana produk Brownies Fudge (RND-BFP-01) pada kategori Cake & Kue, dijual per Pieces (pcs) dengan skema Hybrid (Ready + PO).",
    );
  });

  it("sanitizes integer, decimal, and percent inputs strictly and guards simulate payload", () => {
    expect(sanitizeIntInput("sdfewadfasdf")).toBe("");
    expect(sanitizeIntInput("12a3m4")).toBe("1234");
    expect(sanitizeDecimalInput("abc12,5.9x")).toBe("12.59");
    expect(sanitizeDecimalInput("48000")).toBe("48000");
    expect(sanitizePercentInput("234234")).toBe("99.99");
    expect(sanitizePercentInput("12,5")).toBe("12.5");
    expect(sanitizePercentInput("")).toBe("");

    const badLoss = { ...defaultScenarioForm(), bake_loss_pct: "100" };
    expect(getScenarioValidationError(badLoss)).toMatch(/Susut Panggang/);
    const badPrice = { ...defaultScenarioForm(), selling_price_low: "50000", selling_price_high: "20000" };
    expect(getScenarioValidationError(badPrice)).toMatch(/Harga Jual Tinggi/);
    expect(getScenarioValidationError(defaultScenarioForm())).toBeNull();
  });

  it("filters out empty ingredient rows when building simulate and patch payloads", () => {
    const form = defaultScenarioForm();
    form.lines = [
      makeEmptyLine(0),
      {
        ...makeEmptyLine(1),
        inventory_item_id: "item-uuid-1",
        qty_per_base_recipe: "150",
        override_unit_cost: "",
      },
    ];
    const sim = formToSimulatePayload("RND-01", form);
    expect(sim.sku_code).toBe("RND-01");
    expect(sim.lines).toHaveLength(1);
    expect(sim.lines[0].inventory_item_id).toBe("item-uuid-1");
    expect(sim.lines[0].override_unit_cost).toBeNull();

    const patch = formToScenarioPatch(form);
    expect(patch.clear_benchmark_margin).toBe(true);
    expect((patch.lines as unknown[]).length).toBe(1);
  });
});

describe("tenant-nav longest-prefix matching", () => {
  it("resolves /catalog/plans/* exclusively to Rencana Produk", () => {
    expect(findBreadcrumb("/catalog/plans/create")).toEqual({
      group: "Produk & Resep",
      label: "Rencana Produk",
    });
    expect(findBreadcrumb("/catalog/plans/abc-123")).toEqual({
      group: "Produk & Resep",
      label: "Rencana Produk",
    });
    expect(isNavHrefActive("/catalog/plans/create", "/catalog")).toBe(false);
    expect(isNavHrefActive("/catalog/plans/create", "/catalog/plans")).toBe(true);
    expect(isNavHrefActive("/catalog", "/catalog")).toBe(true);
  });
});
