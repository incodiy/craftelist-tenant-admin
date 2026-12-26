import type { components } from "@/types/api";
import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { FulfillmentMode, InventoryItemDto, ModifierGroupDto, ProductDto, ProductVariantDto } from "./f3-api";

export type OpenApiInventoryItem = components["schemas"]["InventoryItemDto"];
export type OpenApiProduct = components["schemas"]["ProductDto"];
export type OpenApiProductVariant = components["schemas"]["ProductVariantDto"];
export type OpenApiModifierGroup = components["schemas"]["ModifierGroupDto"];
export type OpenApiModifier = components["schemas"]["ModifierDto"];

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
  linked_inventory_item_id?: string;
  product_fulfillment_mode?: FulfillmentMode;
  po_quota_weight?: number;
  selling_price?: string;
  weight_gram?: string;
  prep_time_minutes?: number;
  po_lead_time_hours?: number;
  is_active?: boolean;
}

export interface UpdateModifierGroupPayload {
  name?: string;
  selection_mode?: "SINGLE" | "MULTI";
  min_select?: number;
  max_select?: number;
  is_required?: boolean;
}

export interface ProductModifierGroupLinksDto {
  product_id: string;
  modifier_group_ids: string[];
}

export function getInventoryItem(auth: TenantAuthOptions, itemId: string) {
  return tenantRequest<InventoryItemDto>(`/inventory-items/${itemId}`, { method: "GET" }, auth);
}

export function getProduct(auth: TenantAuthOptions, productId: string) {
  return tenantRequest<ProductDto>(`/products/${productId}`, { method: "GET" }, auth);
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
  return tenantRequest<ProductVariantDto[]>(
    `/products/${productId}/variants`,
    { method: "GET" },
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

export function updateModifierGroup(
  auth: TenantAuthOptions,
  groupId: string,
  payload: UpdateModifierGroupPayload,
) {
  return tenantRequest<ModifierGroupDto>(
    `/modifiers/groups/${groupId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteModifierGroup(auth: TenantAuthOptions, groupId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/modifiers/groups/${groupId}`,
    { method: "DELETE" },
    auth,
  );
}
