import type { components } from "@/types/api";
import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { AvailabilityCheckDto } from "./inventory-items-api";
import type { RecipeIngredientInput } from "./recipes-api";

export type FulfillmentMode = "MADE_TO_STOCK" | "MADE_TO_ORDER_PO" | "HYBRID";
export type OpenApiProduct = components["schemas"]["ProductDto"];
export type OpenApiProductVariant = components["schemas"]["ProductVariantDto"];
export type ProductSummaryDto = components["schemas"]["ProductSummaryDto"];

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
  source_plan_id?: string | null;
  variants: ProductVariantDto[];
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
  barcode?: string | null;
  weight_gram?: string | null;
  prep_time_minutes?: number;
  po_lead_time_hours?: number;
  modifier_group_ids?: string[];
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
    bake_loss_pct?: string;
    ingredients: RecipeIngredientInput[];
  };
}

export interface UpdateProductPayload {
  category_id?: string;
  name?: string;
  slug?: string;
  description?: string;
  is_preorder_enabled?: boolean;
  is_ready_stock_enabled?: boolean;
  is_published_storefront?: boolean;
  image_asset_id?: string | null;
  clear_image?: boolean;
}

export interface UpsertVariantPayload {
  sku_code?: string;
  name?: string;
  barcode?: string;
  clear_barcode?: boolean;
  linked_inventory_item_id?: string;
  product_fulfillment_mode?: FulfillmentMode;
  po_quota_weight?: number;
  selling_price?: string;
  weight_gram?: string;
  clear_weight_gram?: boolean;
  prep_time_minutes?: number;
  po_lead_time_hours?: number;
  is_active?: boolean;
}

export interface ProductModifierGroupLinksDto {
  product_id: string;
  modifier_group_ids: string[];
}

export interface ListProductsQuery {
  page?: number;
  perPage?: number;
  q?: string;
  categoryId?: string;
  isPublished?: boolean;
  hasMarginErosion?: boolean;
  fulfillmentMode?: "WALK_IN" | "PRE_ORDER";
}

export function listProductsPage(auth: TenantAuthOptions, query: ListProductsQuery = {}) {
  const qs = new URLSearchParams();
  qs.set("page", String(Math.max(1, query.page ?? 1)));
  qs.set("per_page", String(Math.min(100, Math.max(1, query.perPage ?? 20))));
  if (query.q?.trim()) qs.set("q", query.q.trim());
  if (query.categoryId) qs.set("category_id", query.categoryId);
  if (typeof query.isPublished === "boolean") qs.set("is_published_storefront", String(query.isPublished));
  if (query.hasMarginErosion) qs.set("has_margin_erosion", "true");
  if (query.fulfillmentMode) qs.set("fulfillment_mode", query.fulfillmentMode);
  return tenantRequest<ProductDto[]>(`/products?${qs.toString()}`, { method: "GET" }, auth);
}

export function listProducts(auth: TenantAuthOptions) {
  return listProductsPage(auth, { page: 1, perPage: 100 });
}

export function getProductsSummary(auth: TenantAuthOptions) {
  return tenantRequest<ProductSummaryDto>("/products/summary", { method: "GET" }, auth);
}

export function checkProductSlug(auth: TenantAuthOptions, slug: string, excludeId?: string) {
  const qs = new URLSearchParams({ slug: slug.trim() });
  if (excludeId) qs.set("exclude_id", excludeId);
  return tenantRequest<AvailabilityCheckDto>(`/products/check-slug?${qs.toString()}`, { method: "GET" }, auth);
}

export function getProduct(auth: TenantAuthOptions, productId: string) {
  return tenantRequest<ProductDto>(`/products/${productId}`, { method: "GET" }, auth);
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

export function updateProduct(
  auth: TenantAuthOptions,
  productId: string,
  payload: UpdateProductPayload,
) {
  return tenantRequest<ProductDto>(
    `/products/${productId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteProduct(auth: TenantAuthOptions, productId: string) {
  return tenantRequest<{ deleted: boolean }>(`/products/${productId}`, { method: "DELETE" }, auth);
}

export function getProductModifierGroups(auth: TenantAuthOptions, productId: string) {
  return tenantRequest<ProductModifierGroupLinksDto>(
    `/products/${productId}/modifier-groups`,
    { method: "GET" },
    auth,
  );
}

export function setProductModifierGroups(
  auth: TenantAuthOptions,
  productId: string,
  modifierGroupIds: string[],
) {
  return tenantRequest<ProductModifierGroupLinksDto>(
    `/products/${productId}/modifier-groups`,
    { method: "PUT", body: JSON.stringify({ modifier_group_ids: modifierGroupIds }) },
    auth,
  );
}

export function listProductVariants(auth: TenantAuthOptions, productId: string) {
  return tenantRequest<ProductVariantDto[]>(`/products/${productId}/variants`, { method: "GET" }, auth);
}

export function createProductVariant(
  auth: TenantAuthOptions,
  productId: string,
  payload: {
    sku_code: string;
    name: string;
    barcode?: string;
    linked_inventory_item_id: string;
    product_fulfillment_mode: FulfillmentMode;
    po_quota_weight: number;
    selling_price: string;
    weight_gram?: string;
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

export function updateProductVariant(
  auth: TenantAuthOptions,
  productId: string,
  variantId: string,
  payload: UpsertVariantPayload,
) {
  return tenantRequest<ProductVariantDto>(
    `/products/${productId}/variants/${variantId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteProductVariant(
  auth: TenantAuthOptions,
  productId: string,
  variantId: string,
) {
  return tenantRequest<{ deleted: boolean }>(
    `/products/${productId}/variants/${variantId}`,
    { method: "DELETE" },
    auth,
  );
}
