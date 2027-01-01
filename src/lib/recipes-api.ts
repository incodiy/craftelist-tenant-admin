import type { components } from "@/types/api";
import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type RecipeIngredientInput = components["schemas"]["RecipeIngredientInput"];
export type RecipeIngredientDto = components["schemas"]["RecipeIngredientDto"];
export type RecipeDto = components["schemas"]["RecipeDto"];
export type UpsertRecipePayload = components["schemas"]["RecipeRequest"];
export type RecipeSummaryDto = components["schemas"]["RecipeSummaryDto"];
export type RecipeVersionNodeDto = components["schemas"]["RecipeVersionNodeDto"];
export type RecipeHistoryEventDto = components["schemas"]["RecipeHistoryEventDto"];
export type RecipeHistoryDto = components["schemas"]["RecipeHistoryDto"];

export interface HppSimulatePayload {
  recipe_multiplier?: string;
  substitutions?: Record<string, string>;
  labor_low_pct?: string;
  labor_high_pct?: string;
  ops_low_pct?: string;
  ops_high_pct?: string;
  risk_pct?: string;
  profit_low_pct?: string;
  profit_high_pct?: string;
  custom_selling_price?: string;
}

export interface ExpandedLineDto {
  item_code: string;
  item_name: string;
  kind: string;
  total_qty: string;
  effective_unit_cost: string;
  batch_cost: string;
  weight_grams: string;
  substituted_from?: string | null;
}

export interface HppSimulationDto {
  sku_code: string;
  active_recipe_multiplier: string;
  effective_yield_qty: string;
  direct_cogs_batch: string;
  ingredients_subtotal: string;
  packaging_subtotal: string;
  labor_low: string;
  labor_high: string;
  ops_low: string;
  ops_high: string;
  risk_cost: string;
  hpp_murni_batch_low: string;
  hpp_murni_batch_high: string;
  hpp_murni_low_unit: string;
  hpp_murni_high_unit: string;
  hpp_murni_unit_low_rounded: string;
  hpp_murni_unit_high_rounded: string;
  recommended_price_low: string;
  recommended_price_high: string;
  benchmark_price_unit: string;
  benchmark_margin_pct?: string;
  active_selling_price_low: string;
  total_revenue_low: string;
  net_profit_batch_low: string;
  net_profit_unit_low: string;
  net_profit_unit_high?: string;
  net_profit_unit_low_rounded: string;
  net_margin_pct_low: string;
  take_home_pay_batch_low: string;
  take_home_unit_low_rounded: string;
  net_weight_grams_per_unit: string;
  negative_margin_warning: boolean;
  expanded_lines: ExpandedLineDto[];
}

export interface RecipeListQuery {
  page?: number;
  perPage?: number;
  search?: string;
  outputItemType?: "FINISHED_GOOD" | "SUB_RECIPE" | "";
  outputInventoryItemId?: string;
  hasSubRecipe?: boolean;
  hasPackaging?: boolean;
  hasBakeLoss?: boolean;
  hasMarginErosion?: boolean;
  isActive?: boolean;
  includeInactive?: boolean;
}

export function buildRecipeQueryString(query: RecipeListQuery = {}): string {
  const qs = new URLSearchParams();
  qs.set("page", String(Math.max(1, Math.floor(query.page ?? 1))));
  qs.set("per_page", String(Math.min(100, Math.max(1, Math.floor(query.perPage ?? 20)))));
  if (query.search?.trim()) qs.set("search", query.search.trim());
  if (query.outputItemType) qs.set("output_item_type", query.outputItemType);
  if (query.outputInventoryItemId?.trim()) {
    qs.set("output_inventory_item_id", query.outputInventoryItemId.trim());
  }
  if (query.hasSubRecipe) qs.set("has_sub_recipe", "true");
  if (query.hasPackaging) qs.set("has_packaging", "true");
  if (query.hasBakeLoss) qs.set("has_bake_loss", "true");
  if (query.hasMarginErosion) qs.set("has_margin_erosion", "true");
  if (typeof query.isActive === "boolean") qs.set("is_active", String(query.isActive));
  if (query.includeInactive) qs.set("include_inactive", "true");
  return qs.toString();
}

export function listRecipesPage(auth: TenantAuthOptions, query: RecipeListQuery = {}) {
  return tenantRequest<RecipeDto[]>(`/recipes?${buildRecipeQueryString(query)}`, { method: "GET" }, auth);
}

export function listRecipes(auth: TenantAuthOptions) {
  return listRecipesPage(auth, { page: 1, perPage: 100 });
}

export function getRecipesSummary(auth: TenantAuthOptions) {
  return tenantRequest<RecipeSummaryDto>("/recipes/summary", { method: "GET" }, auth);
}

export function getRecipe(auth: TenantAuthOptions, recipeId: string) {
  return tenantRequest<RecipeDto>(`/recipes/${recipeId}`, { method: "GET" }, auth);
}

export function createRecipe(auth: TenantAuthOptions, payload: UpsertRecipePayload) {
  return tenantRequest<RecipeDto>("/recipes", { method: "POST", body: JSON.stringify(payload) }, auth);
}

export function updateRecipe(auth: TenantAuthOptions, recipeId: string, payload: UpsertRecipePayload) {
  return tenantRequest<RecipeDto>(`/recipes/${recipeId}`, { method: "PATCH", body: JSON.stringify(payload) }, auth);
}

export function createRecipeRevision(auth: TenantAuthOptions, recipeId: string, payload: UpsertRecipePayload) {
  return tenantRequest<RecipeDto>(
    `/recipes/${recipeId}/revisions`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function activateRecipeVersion(auth: TenantAuthOptions, recipeId: string, reason?: string) {
  return tenantRequest<RecipeDto>(
    `/recipes/${recipeId}/activate`,
    { method: "POST", body: JSON.stringify({ reason: reason?.trim() || null }) },
    auth,
  );
}

export function toggleRecipeActive(
  auth: TenantAuthOptions,
  recipeId: string,
  isActive: boolean,
  reason?: string,
) {
  return tenantRequest<RecipeDto>(
    `/recipes/${recipeId}/toggle-active`,
    { method: "PATCH", body: JSON.stringify({ is_active: isActive, reason: reason?.trim() || null }) },
    auth,
  );
}

export function getRecipeHistory(auth: TenantAuthOptions, recipeId: string) {
  return tenantRequest<RecipeHistoryDto>(`/recipes/${recipeId}/history`, { method: "GET" }, auth);
}

export function deleteRecipe(auth: TenantAuthOptions, recipeId: string) {
  return tenantRequest<{ deleted: boolean }>(`/recipes/${recipeId}`, { method: "DELETE" }, auth);
}

export function cloneRecipe(
  auth: TenantAuthOptions,
  recipeId: string,
  payload: { new_name: string; target_output_inventory_item_id: string; change_note?: string | null },
) {
  return tenantRequest<RecipeDto>(
    `/recipes/${recipeId}/clone`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function simulateRecipeHpp(
  auth: TenantAuthOptions,
  recipeId: string,
  payload: HppSimulatePayload,
) {
  return tenantRequest<HppSimulationDto>(
    `/recipes/${recipeId}/simulate-hpp`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}
