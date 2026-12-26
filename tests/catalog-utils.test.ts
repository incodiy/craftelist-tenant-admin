import { describe, expect, it } from "vitest";
import {
  formatFulfillmentMode,
  getMinVariantPrice,
  slugifyProductName,
} from "../src/features/catalog/catalog-utils";

describe("catalog-utils", () => {
  it("slugifies Indonesian product names cleanly", () => {
    expect(slugifyProductName("Brownies Cokelat & Keju!")).toBe("brownies-cokelat-keju");
    expect(slugifyProductName("  Roti Sobek Lumer  ")).toBe("roti-sobek-lumer");
  });

  it("picks exact minimum active variant price without float drift", () => {
    expect(
      getMinVariantPrice([
        { selling_price: "70000.0000", is_active: true },
        { selling_price: "38000.0000", is_active: true },
        { selling_price: "15000.0000", is_active: false },
      ]),
    ).toBe("38000.0000");
    expect(getMinVariantPrice([])).toBe("0");
  });

  it("formats fulfillment modes to human Indonesian labels", () => {
    expect(formatFulfillmentMode("HYBRID")).toBe("Hybrid (Ready + PO)");
    expect(formatFulfillmentMode("MADE_TO_STOCK")).toBe("Ready Stock");
    expect(formatFulfillmentMode("MADE_TO_ORDER_PO")).toBe("Pre-Order");
  });
});
