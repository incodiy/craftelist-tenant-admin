import { tenantRequest, type TenantAuthOptions } from "./api-client";
import {
  listModifierGroups,
  listModifiers,
  type MasterRefItem,
  type ModifierDto,
  type ModifierGroupDto,
  type ProductDto,
} from "./f3-api";
import { getProductModifierGroups } from "./catalog-api";

export interface PosOutletOption {
  id: string;
  name: string;
  address?: string | null;
  city?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  is_open: boolean;
  auto_complete_walk_in_ready?: boolean;
  daily_po_quota: number;
  po_cutoff_time?: string | null;
}

export interface PosDeliveryZoneOption {
  id: string;
  outlet_id: string;
  name: string;
  flat_fee: string;
  is_active: boolean;
}

export interface PosCourierOption {
  id: string;
  outlet_id?: string | null;
  code: string;
  name: string;
  courier_kind: "INTERNAL" | "INSTANT_APP" | "EXPEDITION";
  default_fee: string;
  estimated_minutes: number;
  contact_name?: string | null;
  contact_phone?: string | null;
  is_active: boolean;
}

export interface PosPaymentMethodOption {
  id: string;
  code: string;
  name: string;
  channel_type: string;
  static_qris_public_url?: string | null;
  is_active: boolean;
}

export interface PosTenantProfile {
  business_name: string;
  slug: string;
  timezone?: string;
  tax_enabled: boolean;
  tax_rate_pct: string;
  service_charge_pct: string;
}

export interface VariantAvailabilityDto {
  variant_id: string;
  product_id: string;
  linked_inventory_item_id: string;
  product_name: string;
  variant_name: string;
  sku_code: string;
  product_fulfillment_mode: string;
  is_ready_stock_enabled: boolean;
  is_preorder_enabled: boolean;
  is_active: boolean;
  product_available: boolean;
  mode_compatible: boolean;
  selling_price: string;
  available_qty: string;
  has_expiring_soon: boolean;
  min_stock_alert?: string | null;
  source_plan_id?: string | null;
}

export interface PosCustomerOption {
  id: string;
  display_name: string;
  phone?: string | null;
  email?: string | null;
  total_orders_count: number;
  is_b2b: boolean;
}

export interface PosProductDto extends ProductDto {
  source_plan_id?: string | null;
  variants: Array<ProductDto["variants"][number] & { min_stock_alert?: string | null }>;
}

export interface ProductModifierGroupWithItems extends ModifierGroupDto {
  modifiers: ModifierDto[];
}

export interface ListPosProductsParams {
  page?: number;
  perPage?: number;
  q?: string;
  categoryId?: string;
  barcode?: string;
  fulfillmentMode?: "WALK_IN" | "PRE_ORDER";
  outletId?: string;
  inStockOnly?: boolean;
}

export function listPosProducts(auth: TenantAuthOptions, params: ListPosProductsParams) {
  const qs = new URLSearchParams();
  qs.set("page", String(params.page ?? 1));
  qs.set("per_page", String(params.perPage ?? 24));
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.categoryId) qs.set("category_id", params.categoryId);
  if (params.barcode?.trim()) qs.set("barcode", params.barcode.trim());
  if (params.fulfillmentMode) qs.set("fulfillment_mode", params.fulfillmentMode);
  if (params.outletId) qs.set("outlet_id", params.outletId);
  if (params.inStockOnly) qs.set("in_stock_only", "true");
  return tenantRequest<PosProductDto[]>(`/products?${qs.toString()}`, { method: "GET" }, auth);
}

export function checkVariantsAvailability(
  auth: TenantAuthOptions,
  payload: { outlet_id: string; order_type: "WALK_IN" | "PRE_ORDER"; variant_ids: string[] },
) {
  return tenantRequest<VariantAvailabilityDto[]>(
    "/products/check-availability",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function listPosCustomers(auth: TenantAuthOptions, q?: string) {
  const qs = new URLSearchParams({ per_page: "20" });
  if (q?.trim()) qs.set("q", q.trim());
  return tenantRequest<PosCustomerOption[]>(`/customers?${qs.toString()}`, { method: "GET" }, auth);
}

export async function fetchModifierCatalog(
  auth: TenantAuthOptions,
): Promise<{ groups: ModifierGroupDto[]; modifiers: ModifierDto[] }> {
  const [groupsRes, modsRes] = await Promise.all([
    listModifierGroups(auth),
    listModifiers(auth),
  ]);
  return {
    groups: groupsRes.data ?? [],
    modifiers: modsRes.data ?? [],
  };
}

export function listPosCategories(auth: TenantAuthOptions) {
  return tenantRequest<Array<MasterRefItem & { category_scope?: string }>>(
    "/masters/categories?per_page=100",
    { method: "GET" },
    auth,
  ).then((res) => ({
    ...res,
    data: (res.data ?? []).filter((c) => !c.category_scope || c.category_scope !== "INVENTORY"),
  }));
}

export function listPosOutlets(auth: TenantAuthOptions) {
  return tenantRequest<PosOutletOption[]>("/outlets?per_page=50", { method: "GET" }, auth);
}

export function listPosPaymentMethods(auth: TenantAuthOptions) {
  return tenantRequest<PosPaymentMethodOption[]>(
    "/masters/payment-methods?per_page=50",
    { method: "GET" },
    auth,
  );
}

export function listPosDeliveryZones(auth: TenantAuthOptions, outletId: string) {
  const qs = new URLSearchParams({ per_page: "100", active_only: "true" });
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<PosDeliveryZoneOption[]>(
    `/masters/delivery-zones?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}

export function listPosCouriers(auth: TenantAuthOptions, outletId: string) {
  const qs = new URLSearchParams({ per_page: "100", active_only: "true" });
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<PosCourierOption[]>(
    `/masters/couriers?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}

export function getPosTenantProfile(auth: TenantAuthOptions) {
  return tenantRequest<PosTenantProfile>("/tenant/profile", { method: "GET" }, auth);
}

export async function loadProductModifierGroups(
  auth: TenantAuthOptions,
  productId: string,
  cachedCatalog?: { groups: ModifierGroupDto[]; modifiers: ModifierDto[] },
): Promise<ProductModifierGroupWithItems[]> {
  const linkRes = await getProductModifierGroups(auth, productId);
  const linkedIds = linkRes.data?.modifier_group_ids ?? [];
  if (linkedIds.length === 0) return [];
  const catalog = cachedCatalog ?? (await fetchModifierCatalog(auth));
  const groupById = new Map(catalog.groups.map((g) => [g.id, g]));
  const modsByGroup = new Map<string, ModifierDto[]>();
  for (const mod of catalog.modifiers) {
    const arr = modsByGroup.get(mod.modifier_group_id) ?? [];
    arr.push(mod);
    modsByGroup.set(mod.modifier_group_id, arr);
  }
  const out: ProductModifierGroupWithItems[] = [];
  for (const gid of linkedIds) {
    const g = groupById.get(gid);
    if (!g) continue;
    out.push({ ...g, modifiers: modsByGroup.get(gid) ?? [] });
  }
  return out;
}
