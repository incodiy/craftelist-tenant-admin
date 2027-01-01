import type { components } from "@/types/api";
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

export interface MasterRefItem {
  id: string;
  code?: string;
  name: string;
}

export type OpenApiInventoryItem = components["schemas"]["InventoryItemDto"];
export type InventoryItemSummaryDto = components["schemas"]["InventoryItemSummaryDto"];
export type AvailabilityCheckDto = components["schemas"]["AvailabilityCheckDto"];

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
  reference_unit_cost: string | null;
  cost_visible: boolean;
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
  reference_unit_cost?: string;
  min_stock_alert?: string;
  default_shelf_life_days?: number | null;
  clear_shelf_life?: boolean;
  purchase_unit_id?: string | null;
  clear_purchase_unit?: boolean;
  default_storage_location_id?: string | null;
  clear_storage_location?: boolean;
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

export function getInventoryItem(auth: TenantAuthOptions, itemId: string) {
  return tenantRequest<InventoryItemDto>(`/inventory-items/${itemId}`, { method: "GET" }, auth);
}

export function getInventoryItemsSummary(auth: TenantAuthOptions) {
  return tenantRequest<InventoryItemSummaryDto>("/inventory-items/summary", { method: "GET" }, auth);
}

export function checkInventoryItemSku(
  auth: TenantAuthOptions,
  sku: string,
  excludeId?: string,
) {
  const qs = new URLSearchParams({ sku: sku.trim() });
  if (excludeId) qs.set("exclude_id", excludeId);
  return tenantRequest<AvailabilityCheckDto>(
    `/inventory-items/check-sku?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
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
