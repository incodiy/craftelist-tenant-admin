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
  is_open: boolean;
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
  tax_enabled: boolean;
  tax_rate_pct: string;
  service_charge_pct: string;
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
  return tenantRequest<ProductDto[]>(`/products?${qs.toString()}`, { method: "GET" }, auth);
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
): Promise<ProductModifierGroupWithItems[]> {
  const [linkRes, groupsRes, modsRes] = await Promise.all([
    getProductModifierGroups(auth, productId),
    listModifierGroups(auth),
    listModifiers(auth),
  ]);
  const linkedIds = linkRes.data?.modifier_group_ids ?? [];
  if (linkedIds.length === 0) return [];
  const groupById = new Map((groupsRes.data ?? []).map((g) => [g.id, g]));
  const modsByGroup = new Map<string, ModifierDto[]>();
  for (const mod of modsRes.data ?? []) {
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
