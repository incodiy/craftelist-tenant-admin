import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type {
  ItemSubstitutionMembershipDto,
  ItemSubstitutionMembershipInput,
} from "./product-studio-api";

export type InventoryItemType =
  | "RAW_MATERIAL"
  | "PACKAGING"
  | "SUB_RECIPE"
  | "FINISHED_GOOD";

export type FulfillmentMode = "MADE_TO_STOCK" | "MADE_TO_ORDER_PO" | "HYBRID";
export type SelectionMode = "SINGLE" | "MULTI";
export type DeductionTrigger = "ON_PRODUCTION" | "ON_SALE_FULFILLMENT";

export interface MasterRefItem {
  id: string;
  code?: string;
  name: string;
}

export interface InventoryItemDto {
  id: string;
  sku_code: string;
  name: string;
  item_type: InventoryItemType;
  category_id: string;
  base_unit_id: string;
  base_unit_code?: string;
  base_unit_name?: string;
  purchase_unit_id?: string | null;
  pack_size_base_qty: string;
  reference_unit_cost: string;
  min_stock_alert: string;
  default_shelf_life_days?: number | null;
  default_storage_location_id?: string | null;
  substitution_group?: string | null;
  substitution_group_id?: string | null;
  substitution_group_code?: string | null;
  substitution_group_name?: string | null;
  substitution_groups?: ItemSubstitutionMembershipDto[];
  grams_per_base_unit?: string | null;
  preferred_supplier_id?: string | null;
  preferred_supplier_name?: string | null;
  preferred_supplier_pack_price?: string | null;
  preferred_supplier_pack_size?: string | null;
  image_asset_id?: string | null;
  image_url?: string | null;
}

export interface UpsertInventoryItemPayload {
  sku_code: string;
  name: string;
  item_type: InventoryItemType;
  category_id: string;
  base_unit_id: string;
  pack_size_base_qty?: string;
  pack_price?: string | null;
  sync_supplier_quote?: boolean;
  reference_unit_cost: string;
  min_stock_alert?: string;
  default_shelf_life_days?: number | null;
  purchase_unit_id?: string | null;
  default_storage_location_id?: string | null;
  substitution_group?: string | null;
  substitution_group_id?: string | null;
  substitution_memberships?: ItemSubstitutionMembershipInput[];
  clear_substitution_group?: boolean;
  grams_per_base_unit?: string | null;
  clear_grams_per_base_unit?: boolean;
  preferred_supplier_id?: string | null;
  clear_preferred_supplier?: boolean;
  image_asset_id?: string | null;
  clear_image?: boolean;
}

export interface ProductVariantDto {
  id: string;
  product_id: string;
  sku_code: string;
  name: string;
  barcode?: string | null;
  linked_inventory_item_id: string;
  product_fulfillment_mode: FulfillmentMode;
  po_quota_weight: number;
  selling_price: string;
  weight_gram?: string | null;
  prep_time_minutes?: number;
  po_lead_time_hours?: number;
  is_active: boolean;
  live_hpp_murni_low?: string | null;
  is_margin_eroded: boolean;
  available_qty?: string | null;
  has_expiring_soon?: boolean;
}

export interface ProductDto {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description?: string | null;
  is_preorder_enabled: boolean;
  is_ready_stock_enabled: boolean;
  is_published_storefront: boolean;
  image_asset_id?: string | null;
  image_public_url?: string | null;
  variants: ProductVariantDto[];
}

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

export interface CreateProductWithRecipePayload {
  product: {
    category_id: string;
    name: string;
    slug: string;
    description?: string | null;
    is_preorder_enabled: boolean;
    is_ready_stock_enabled: boolean;
    is_published_storefront: boolean;
    image_asset_id?: string | null;
  };
  sku_code: string;
  variant_name: string;
  base_unit_id: string;
  selling_price: string;
  product_fulfillment_mode: FulfillmentMode;
  po_quota_weight: number;
  recipe: {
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
    ingredients: RecipeIngredientInput[];
  };
}

export interface ModifierGroupDto {
  id: string;
  name: string;
  selection_mode: SelectionMode;
  min_select: number;
  max_select: number;
  is_required: boolean;
}

export interface ModifierDto {
  id: string;
  modifier_group_id: string;
  name: string;
  price_delta: string;
  linked_inventory_item_id?: string | null;
  linked_qty_base?: string | null;
  deduction_trigger?: DeductionTrigger | null;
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

export interface InventoryItemListQuery {
  page?: number;
  perPage?: number;
  itemType?: InventoryItemType | "";
  excludeType?: InventoryItemType | "";
  categoryId?: string;
  search?: string;
  ids?: string[];
}

export function buildInventoryItemQueryString(query: InventoryItemListQuery = {}): string {
  const qs = new URLSearchParams();
  qs.set("page", String(Math.max(1, Math.floor(query.page ?? 1))));
  qs.set("per_page", String(Math.min(100, Math.max(1, Math.floor(query.perPage ?? 20)))));
  if (query.itemType) qs.set("item_type", query.itemType);
  if (query.excludeType) qs.set("exclude_type", query.excludeType);
  if (query.categoryId?.trim()) qs.set("category_id", query.categoryId.trim());
  if (query.search?.trim()) qs.set("search", query.search.trim());
  if (query.ids && query.ids.length > 0) qs.set("ids", query.ids.slice(0, 100).join(","));
  return qs.toString();
}

export function listInventoryItemsPage(
  auth: TenantAuthOptions,
  query: InventoryItemListQuery = {},
  signal?: AbortSignal,
) {
  const qs = buildInventoryItemQueryString(query);
  return tenantRequest<InventoryItemDto[]>(`/inventory-items?${qs}`, { method: "GET", signal }, auth);
}

export function listInventoryItems(
  auth: TenantAuthOptions,
  itemType?: InventoryItemType | "",
) {
  return listInventoryItemsPage(auth, { page: 1, perPage: 100, itemType });
}

export function createInventoryItem(auth: TenantAuthOptions, payload: UpsertInventoryItemPayload) {
  return tenantRequest<InventoryItemDto>(
    "/inventory-items",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateInventoryItem(
  auth: TenantAuthOptions,
  id: string,
  payload: UpsertInventoryItemPayload,
) {
  return tenantRequest<InventoryItemDto>(
    `/inventory-items/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteInventoryItem(auth: TenantAuthOptions, id: string) {
  return tenantRequest<{ deleted: boolean }>(`/inventory-items/${id}`, { method: "DELETE" }, auth);
}

export function listProducts(auth: TenantAuthOptions) {
  return tenantRequest<ProductDto[]>("/products?page=1&per_page=100", { method: "GET" }, auth);
}

export function createProductWithRecipe(
  auth: TenantAuthOptions,
  payload: CreateProductWithRecipePayload,
) {
  return tenantRequest<ProductDto>(
    "/products/with-recipe",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function createProductVariant(
  auth: TenantAuthOptions,
  productId: string,
  payload: {
    sku_code: string;
    name: string;
    linked_inventory_item_id: string;
    product_fulfillment_mode: FulfillmentMode;
    po_quota_weight: number;
    selling_price: string;
    prep_time_minutes?: number;
    po_lead_time_hours?: number;
  },
) {
  return tenantRequest<ProductVariantDto>(
    `/products/${productId}/variants`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteProduct(auth: TenantAuthOptions, productId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/products/${productId}`,
    { method: "DELETE" },
    auth,
  );
}

export function listModifierGroups(auth: TenantAuthOptions) {
  return tenantRequest<ModifierGroupDto[]>("/modifiers/groups?page=1&per_page=100", { method: "GET" }, auth);
}

export function createModifierGroup(
  auth: TenantAuthOptions,
  payload: Omit<ModifierGroupDto, "id">,
) {
  return tenantRequest<ModifierGroupDto>(
    "/modifiers/groups",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function listModifiers(auth: TenantAuthOptions, groupId?: string) {
  const qs = new URLSearchParams({ page: "1", per_page: "100" });
  if (groupId) qs.set("modifier_group_id", groupId);
  return tenantRequest<ModifierDto[]>(`/modifiers?${qs.toString()}`, { method: "GET" }, auth);
}

export function createModifier(
  auth: TenantAuthOptions,
  payload: Omit<ModifierDto, "id">,
) {
  return tenantRequest<ModifierDto>(
    "/modifiers",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateModifier(
  auth: TenantAuthOptions,
  modifierId: string,
  payload: Omit<ModifierDto, "id">,
) {
  return tenantRequest<ModifierDto>(
    `/modifiers/${modifierId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteModifier(auth: TenantAuthOptions, modifierId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/modifiers/${modifierId}`,
    { method: "DELETE" },
    auth,
  );
}

export function listRecipes(auth: TenantAuthOptions) {
  return tenantRequest<RecipeDto[]>("/recipes?page=1&per_page=100", { method: "GET" }, auth);
}

export function createRecipe(
  auth: TenantAuthOptions,
  payload: {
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
  },
) {
  return tenantRequest<RecipeDto>("/recipes", { method: "POST", body: JSON.stringify(payload) }, auth);
}

export function updateRecipe(
  auth: TenantAuthOptions,
  recipeId: string,
  payload: {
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
  },
) {
  return tenantRequest<RecipeDto>(
    `/recipes/${recipeId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteRecipe(auth: TenantAuthOptions, recipeId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/recipes/${recipeId}`,
    { method: "DELETE" },
    auth,
  );
}

export function cloneRecipe(
  auth: TenantAuthOptions,
  recipeId: string,
  payload: { new_name: string; target_output_inventory_item_id: string },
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
