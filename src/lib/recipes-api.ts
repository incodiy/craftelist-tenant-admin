import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { InventoryItemType } from "./inventory-items-api";

export interface RecipeIngredientInput {
  inventory_item_id: string;
  qty_per_base_recipe: string;
  scales_with_yield: boolean;
  is_packaging: boolean;
  substitution_group?: string | null;
  substitution_group_id?: string | null;
}

export interface RecipeIngredientDto extends RecipeIngredientInput {
  sku_code: string;
  item_name: string;
  item_type: InventoryItemType;
  reference_unit_cost: string;
}

export interface RecipeDto {
  id: string;
  output_inventory_item_id: string;
  name: string;
  version: number;
  is_active: boolean;
  base_recipe_multiplier: string;
  expected_yield_qty: string;
  labor_low_pct: string;
  labor_high_pct: string;
  ops_low_pct: string;
  ops_high_pct: string;
  risk_pct: string;
  profit_low_pct: string;
  profit_high_pct: string;
  estimated_prep_minutes?: number;
  bake_loss_pct?: string;
  ingredients: RecipeIngredientDto[];
}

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

export interface UpsertRecipePayload {
  output_inventory_item_id: string;
  name: string;
  base_recipe_multiplier: string;
  expected_yield_qty: string;
  labor_low_pct?: string;
  labor_high_pct?: string;
  ops_low_pct?: string;
  ops_high_pct?: string;
  risk_pct?: string;
  profit_low_pct?: string;
  profit_high_pct?: string;
  estimated_prep_minutes?: number;
  bake_loss_pct?: string;
  ingredients: RecipeIngredientInput[];
}

export function listRecipes(auth: TenantAuthOptions) {
  return tenantRequest<RecipeDto[]>("/recipes?page=1&per_page=100", { method: "GET" }, auth);
}

export function createRecipe(auth: TenantAuthOptions, payload: UpsertRecipePayload) {
  return tenantRequest<RecipeDto>("/recipes", { method: "POST", body: JSON.stringify(payload) }, auth);
}

export function updateRecipe(auth: TenantAuthOptions, recipeId: string, payload: UpsertRecipePayload) {
  return tenantRequest<RecipeDto>(`/recipes/${recipeId}`, { method: "PATCH", body: JSON.stringify(payload) }, auth);
}

export function deleteRecipe(auth: TenantAuthOptions, recipeId: string) {
  return tenantRequest<{ deleted: boolean }>(`/recipes/${recipeId}`, { method: "DELETE" }, auth);
}

export function cloneRecipe(
  auth: TenantAuthOptions,
  recipeId: string,
  payload: { new_name: string; target_output_inventory_item_id: string },
) {
  return tenantRequest<RecipeDto>(`/recipes/${recipeId}/clone`, { method: "POST", body: JSON.stringify(payload) }, auth);
}

export function simulateRecipeHpp(
  auth: TenantAuthOptions,
  recipeId: string,
  payload: HppSimulatePayload,
) {
  return tenantRequest<HppSimulationDto>(`/recipes/${recipeId}/simulate-hpp`, { method: "POST", body: JSON.stringify(payload) }, auth);
}
