import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cloneRecipe,
  createProductWithRecipe,
  listInventoryItems,
  simulateRecipeHpp,
} from "../src/lib/f3-api";

vi.mock("../src/lib/env", () => ({
  readApiBaseUrl: () => "https://api.craftelist.test/api/v1",
}));

const auth = { token: "tok-test", tenantId: "tenant-1" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("f3-api catalog, recipes, and HPP simulator client", () => {
  it("lists inventory items with item_type filter", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, message: "ok", data: [] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await listInventoryItems(auth, "PACKAGING");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/v1/inventory-items?");
    expect(url).toContain("item_type=PACKAGING");
    expect((init.headers as Record<string, string>)["X-Tenant-Id"]).toBe("tenant-1");
  });

  it("posts atomic product with recipe payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, message: "created", data: { id: "p-1", variants: [] } }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createProductWithRecipe(auth, {
      product: {
        category_id: "cat-1",
        name: "Brownies Citra",
        slug: "brownies-citra",
        description: "<p>Lezat</p>",
        is_preorder_enabled: true,
        is_ready_stock_enabled: true,
        is_published_storefront: true,
      },
      sku_code: "BCG-REG",
      variant_name: "Reguler",
      base_unit_id: "unit-1",
      selling_price: "55000",
      product_fulfillment_mode: "HYBRID",
      po_quota_weight: 1,
      recipe: {
        name: "Resep BCG-REG",
        base_recipe_multiplier: "4",
        expected_yield_qty: "5",
        ingredients: [
          { inventory_item_id: "i-1", qty_per_base_recipe: "150", scales_with_yield: true, is_packaging: false },
        ],
      },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.craftelist.test/api/v1/products/with-recipe");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body)).sku_code).toBe("BCG-REG");
  });

  it("clones recipe via POST /recipes/{id}/clone", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, message: "cloned", data: { id: "r-2", version: 2 } }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await cloneRecipe(auth, "r-1", {
      new_name: "Resep Clone",
      target_output_inventory_item_id: "fg-2",
    });
    expect(res.data.version).toBe(2);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.craftelist.test/api/v1/recipes/r-1/clone");
  });

  it("simulates HPP with substitutions and overhead overrides", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            hpp_murni_unit_low_rounded: "35027",
            net_profit_unit_low_rounded: "19973",
            negative_margin_warning: false,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await simulateRecipeHpp(auth, "r-1", {
      recipe_multiplier: "4",
      substitutions: { COKELAT_BUBUK: "item-bensdorp" },
      custom_selling_price: "55000",
    });
    expect(res.data.hpp_murni_unit_low_rounded).toBe("35027");
    expect(res.data.negative_margin_warning).toBe(false);
  });

  it("propagates honest server 422 errors without fallback data", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: "Sub-recipe maksimal 1 level (rekursi 2-level dilarang)",
        }),
        { status: 422, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(simulateRecipeHpp(auth, "bad-id", {})).rejects.toThrow(
      "Sub-recipe maksimal 1 level",
    );
  });
});
