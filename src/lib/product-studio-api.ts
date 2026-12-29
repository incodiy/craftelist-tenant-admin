import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type ProductPlanStatus = "DRAFT" | "READY_FOR_LAUNCH" | "LAUNCHED" | "ARCHIVED";

export interface SubstitutionGroupDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  usage_count: number;
}

export interface SupplierItemPriceDto {
  id: string;
  supplier_id: string;
  supplier_code: string;
  supplier_name: string;
  inventory_item_id: string;
  item_sku_code: string;
  item_name: string;
  base_unit_code: string;
  purchase_unit_id?: string | null;
  purchase_unit_code?: string | null;
  pack_size_base_qty: string;
  pack_price: string;
  unit_price_base: string;
  lead_time_days?: number | null;
  moq_pack_qty?: string | null;
  is_active: boolean;
  is_expired: boolean;
  quoted_at: string;
  expires_at?: string | null;
  notes?: string | null;
}

export interface PoPriceStatsDto {
  lookback_days: number;
  po_sample_count: number;
  latest_po_unit_cost?: string | null;
  latest_po_date?: string | null;
  latest_supplier_name?: string | null;
  min_po_unit_cost?: string | null;
  max_po_unit_cost?: string | null;
  avg_po_unit_cost?: string | null;
}

export interface SubstitutionAlternativeDto {
  inventory_item_id: string;
  sku_code: string;
  name: string;
  base_unit_id: string;
  base_unit_code: string;
  conversion_factor_to_target: string;
  normalized_reference_cost: string;
  best_supplier_quote_cost?: string | null;
  best_supplier_name?: string | null;
  best_quote_id?: string | null;
  best_moq_pack_qty?: string | null;
}

export interface ItemPriceIntelligenceDto {
  inventory_item_id: string;
  sku_code: string;
  name: string;
  base_unit_id: string;
  base_unit_code: string;
  reference_unit_cost: string;
  preferred_supplier_id?: string | null;
  preferred_supplier_name?: string | null;
  substitution_group_id?: string | null;
  substitution_group_code?: string | null;
  po_history: PoPriceStatsDto;
  supplier_quotes: SupplierItemPriceDto[];
  substitution_alternatives: SubstitutionAlternativeDto[];
  skipped_candidate_warnings: string[];
}

export interface ProductPlanLineDto {
  id?: string;
  inventory_item_id: string;
  sku_code: string;
  item_name: string;
  item_type: string;
  base_unit_code: string;
  reference_unit_cost: string;
  grams_per_base_unit?: string | null;
  qty_per_base_recipe: string;
  scales_with_yield: boolean;
  is_packaging: boolean;
  substitution_group_id?: string | null;
  substitution_group_code?: string | null;
  selected_supplier_price_id?: string | null;
  override_unit_cost?: string | null;
  sort_order: number;
  notes?: string | null;
}

export interface PlanLineInputPayload {
  inventory_item_id: string;
  qty_per_base_recipe: string;
  scales_with_yield?: boolean;
  is_packaging?: boolean;
  substitution_group_id?: string | null;
  selected_supplier_price_id?: string | null;
  override_unit_cost?: string | null;
  sort_order?: number;
  notes?: string | null;
}

export interface ProductPlanScenarioDto {
  id: string;
  plan_id: string;
  name: string;
  is_default: boolean;
  recipe_multiplier: string;
  expected_yield_qty: string;
  bake_loss_pct: string;
  labor_low_pct: string;
  labor_high_pct: string;
  ops_low_pct: string;
  ops_high_pct: string;
  risk_pct: string;
  profit_low_pct: string;
  profit_high_pct: string;
  benchmark_margin_pct?: string | null;
  selling_price_low: string;
  selling_price_high: string;
  po_quota_weight: number;
  fulfillment_mode: "MADE_TO_STOCK" | "MADE_TO_ORDER_PO" | "HYBRID";
  avg_order_qty: number;
  notes?: string | null;
  lines: ProductPlanLineDto[];
}

export interface ProductPlanSummaryDto {
  id: string;
  code?: string | null;
  name: string;
  category_id: string;
  category_name: string;
  output_unit_id: string;
  output_unit_code: string;
  status: ProductPlanStatus;
  estimated_prep_minutes: number;
  scenario_count: number;
  launched_product_id?: string | null;
  launched_variant_id?: string | null;
  launched_recipe_id?: string | null;
  launched_scenario_id?: string | null;
  updated_at: string;
}

export interface ProductPlanDetailDto extends Omit<ProductPlanSummaryDto, "scenario_count"> {
  notes?: string | null;
  created_at: string;
  scenarios: ProductPlanScenarioDto[];
}

export interface PlanCostDriverDto {
  item_code: string;
  item_name: string;
  batch_cost: string;
  share_pct: string;
  cheapest_unit_cost: string;
  potential_saving_batch: string;
  cheapest_label?: string | null;
  cheapest_moq_pack_qty?: string | null;
}

export interface PlanChannelPreviewDto {
  provider: string;
  channel_code: string;
  label: string;
  bearer: "CUSTOMER" | "MERCHANT" | "SPLIT";
  avg_order_qty: number;
  fee_per_order: string;
  fee_per_unit_merchant: string;
  net_profit_unit_low_after_fee: string;
  net_profit_unit_high_after_fee: string;
  net_margin_pct_low_after_fee: string;
}

export type CostSourceKind =
  | "OVERRIDE"
  | "SELECTED_QUOTE"
  | "PREFERRED_SUPPLIER_QUOTE"
  | "REFERENCE"
  | "SUB_RECIPE_EXPANDED";

export type ChannelPreviewStatus =
  | "READY"
  | "USING_BENCHMARK"
  | "PRICE_NOT_SET"
  | "NO_ACTIVE_CHANNELS";

export interface PlanLineCostSummaryDto {
  item_code: string;
  item_name: string;
  kind: "RAW_MATERIAL" | "PACKAGING" | "SUB_RECIPE";
  total_qty: string;
  active_unit_cost: string;
  active_source: CostSourceKind;
  batch_cost: string;
  share_pct: string;
}

export interface CodeSuggestionDto {
  suggested_code: string;
  candidate_code: string;
  is_available: boolean;
  conflict_source?: "PRODUCT_PLAN" | "INVENTORY_ITEM" | "PRODUCT_VARIANT" | null;
  conflict_label?: string | null;
}

export interface PlanSimulationOutputDto {
  sku_code: string;
  active_recipe_multiplier: string;
  effective_yield_qty: string;
  ingredients_subtotal: string;
  packaging_subtotal: string;
  direct_cogs_batch: string;
  labor_low: string;
  labor_high: string;
  ops_low: string;
  ops_high: string;
  risk_cost: string;
  active_hpp_batch_low: string;
  active_hpp_batch_high: string;
  active_hpp_unit_low: string;
  active_hpp_unit_high: string;
  active_hpp_unit_low_rounded: string;
  active_hpp_unit_high_rounded: string;
  best_case_material_batch: string;
  worst_case_material_batch: string;
  best_case_hpp_unit_low: string;
  worst_case_hpp_unit_high: string;
  best_case_reasons: string[];
  worst_case_reasons: string[];
  recommended_price_unit_low: string;
  recommended_price_unit_high: string;
  benchmark_price_unit: string;
  benchmark_margin_pct: string;
  selling_price_low: string;
  selling_price_high: string;
  price_not_set: boolean;
  net_profit_unit_low: string;
  net_profit_unit_high: string;
  net_profit_batch_low: string;
  net_profit_batch_high: string;
  net_margin_pct_low: string;
  net_margin_pct_high: string;
  take_home_batch_low: string;
  take_home_unit_low_rounded: string;
  is_margin_erosion: boolean;
  raw_weight_batch_grams: string;
  baked_weight_batch_grams: string;
  net_weight_grams_per_unit: string;
  cost_per_100g_active: string;
  all_lines_packaging_warning: boolean;
  estimated_weight_items: string[];
  missing_cost_warnings: string[];
  skipped_candidate_warnings: string[];
  inactive_quote_items: string[];
  line_costs: PlanLineCostSummaryDto[];
  cost_drivers: PlanCostDriverDto[];
  active_channel_count: number;
  channel_preview_status: ChannelPreviewStatus;
  channel_preview_basis_price: string;
  channel_previews: PlanChannelPreviewDto[];
}

export interface SimulatePlanPayload {
  sku_code?: string;
  recipe_multiplier?: string;
  expected_yield_qty?: string;
  bake_loss_pct?: string;
  labor_low_pct?: string;
  labor_high_pct?: string;
  ops_low_pct?: string;
  ops_high_pct?: string;
  risk_pct?: string;
  profit_low_pct?: string;
  profit_high_pct?: string;
  benchmark_margin_pct?: string;
  selling_price_low?: string;
  selling_price_high?: string;
  avg_order_qty?: number;
  lookback_days?: number;
  lines: PlanLineInputPayload[];
}

export interface PromotePlanPayload {
  scenario_id: string;
  mode: "NEW_PRODUCT" | "ADD_VARIANT";
  target_product_id?: string | null;
  product_name?: string;
  product_slug?: string;
  description_html?: string;
  variant_name: string;
  sku_code: string;
  chosen_selling_price: string;
  image_asset_id?: string | null;
  is_published_storefront?: boolean;
}

export interface PromotePlanResponseDto {
  plan_id: string;
  scenario_id: string;
  launched_product_id: string;
  launched_variant_id: string;
  launched_inventory_item_id: string;
  launched_recipe_id: string;
  status: string;
}

export function listSubstitutionGroups(auth: TenantAuthOptions) {
  return tenantRequest<SubstitutionGroupDto[]>("/masters/substitution-groups?page=1&per_page=100", { method: "GET" }, auth);
}

export function listSupplierItemPrices(
  auth: TenantAuthOptions,
  opts: { supplierId?: string; inventoryItemId?: string; activeOnly?: boolean } = {},
) {
  const qs = new URLSearchParams({ page: "1", per_page: "100" });
  if (opts.supplierId) qs.set("supplier_id", opts.supplierId);
  if (opts.inventoryItemId) qs.set("inventory_item_id", opts.inventoryItemId);
  if (opts.activeOnly) qs.set("active_only", "true");
  return tenantRequest<SupplierItemPriceDto[]>(`/supplier-item-prices?${qs.toString()}`, { method: "GET" }, auth);
}

export function createSupplierItemPrice(auth: TenantAuthOptions, payload: Record<string, unknown>) {
  return tenantRequest<SupplierItemPriceDto>(
    "/supplier-item-prices",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateSupplierItemPrice(auth: TenantAuthOptions, id: string, payload: Record<string, unknown>) {
  return tenantRequest<SupplierItemPriceDto>(
    `/supplier-item-prices/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteSupplierItemPrice(auth: TenantAuthOptions, id: string) {
  return tenantRequest<null>(`/supplier-item-prices/${id}`, { method: "DELETE" }, auth);
}

export function getItemPriceIntelligence(auth: TenantAuthOptions, itemId: string, lookbackDays = 180) {
  return tenantRequest<ItemPriceIntelligenceDto>(
    `/inventory-items/${itemId}/price-intelligence?lookback_days=${lookbackDays}`,
    { method: "GET" },
    auth,
  );
}

export function listProductPlans(auth: TenantAuthOptions, status?: string) {
  const qs = new URLSearchParams({ page: "1", per_page: "100" });
  if (status) qs.set("status", status);
  return tenantRequest<ProductPlanSummaryDto[]>(`/product-plans?${qs.toString()}`, { method: "GET" }, auth);
}

export function getProductPlan(auth: TenantAuthOptions, id: string) {
  return tenantRequest<ProductPlanDetailDto>(`/product-plans/${id}`, { method: "GET" }, auth);
}

export function createProductPlan(auth: TenantAuthOptions, payload: Record<string, unknown>) {
  return tenantRequest<ProductPlanDetailDto>("/product-plans", { method: "POST", body: JSON.stringify(payload) }, auth);
}

export function updateProductPlan(auth: TenantAuthOptions, id: string, payload: Record<string, unknown>) {
  return tenantRequest<ProductPlanDetailDto>(`/product-plans/${id}`, { method: "PATCH", body: JSON.stringify(payload) }, auth);
}

export function deleteProductPlan(auth: TenantAuthOptions, id: string) {
  return tenantRequest<null>(`/product-plans/${id}`, { method: "DELETE" }, auth);
}

export function createPlanFromRecipe(auth: TenantAuthOptions, recipeId: string) {
  return tenantRequest<ProductPlanDetailDto>(`/product-plans/from-recipe/${recipeId}`, { method: "POST" }, auth);
}

export function simulateProductPlan(
  auth: TenantAuthOptions,
  payload: SimulatePlanPayload,
  signal?: AbortSignal,
) {
  return tenantRequest<PlanSimulationOutputDto>(
    "/product-plans/simulate",
    { method: "POST", body: JSON.stringify(payload), signal },
    auth,
  );
}

export function suggestProductPlanCode(
  auth: TenantAuthOptions,
  params: { name?: string; code?: string; excludeId?: string },
  signal?: AbortSignal,
) {
  const qs = new URLSearchParams();
  if (params.name?.trim()) qs.set("name", params.name.trim());
  if (params.code?.trim()) qs.set("code", params.code.trim());
  if (params.excludeId?.trim()) qs.set("exclude_id", params.excludeId.trim());
  const q = qs.toString();
  return tenantRequest<CodeSuggestionDto>(
    `/product-plans/code-suggestion${q ? `?${q}` : ""}`,
    { method: "GET", signal },
    auth,
  );
}

export function createPlanScenario(auth: TenantAuthOptions, planId: string, payload: Record<string, unknown>) {
  return tenantRequest<ProductPlanDetailDto>(`/product-plans/${planId}/scenarios`, { method: "POST", body: JSON.stringify(payload) }, auth);
}

export function updatePlanScenario(
  auth: TenantAuthOptions,
  planId: string,
  scenarioId: string,
  payload: Record<string, unknown>,
) {
  return tenantRequest<ProductPlanDetailDto>(
    `/product-plans/${planId}/scenarios/${scenarioId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deletePlanScenario(auth: TenantAuthOptions, planId: string, scenarioId: string) {
  return tenantRequest<ProductPlanDetailDto>(
    `/product-plans/${planId}/scenarios/${scenarioId}`,
    { method: "DELETE" },
    auth,
  );
}

export function clonePlanScenario(auth: TenantAuthOptions, planId: string, scenarioId: string, newName: string) {
  return tenantRequest<ProductPlanDetailDto>(
    `/product-plans/${planId}/scenarios/${scenarioId}/clone`,
    { method: "POST", body: JSON.stringify({ new_name: newName }) },
    auth,
  );
}

export function promoteProductPlan(auth: TenantAuthOptions, planId: string, payload: PromotePlanPayload) {
  return tenantRequest<PromotePlanResponseDto>(
    `/product-plans/${planId}/promote`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}
