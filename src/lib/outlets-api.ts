import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface OutletDto {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  district?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  is_open: boolean;
  operating_hours_json?: Record<string, unknown> | null;
  whatsapp_number?: string | null;
  directory_opt_in: boolean;
  production_source_warehouse_id?: string | null;
  production_source_warehouse_name?: string | null;
  strict_po_material_check: boolean;
  auto_complete_walk_in_ready?: boolean;
  daily_po_quota: number;
  po_quota_unlimited?: boolean;
  closed_weekdays?: number[];
  auto_close_national_holidays?: boolean;
  po_cutoff_time?: string | null;
  po_reservation_ttl_minutes: number;
  qr_token: string;
  warehouse_count: number;
  staff_count: number;
  delivery_zone_count: number;
  open_shift_count: number;
  active_order_count: number;
  created_at: string;
  updated_at: string;
}

export interface OutletDetailDto extends OutletDto {
  lot_count: number;
  order_count: number;
  batch_count: number;
}

export interface CreateOutletPayload {
  code: string;
  name: string;
  address?: string;
  city?: string;
  district?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  operating_hours_json?: Record<string, unknown> | null;
  whatsapp_number?: string | null;
  directory_opt_in?: boolean;
  production_source_warehouse_id?: string | null;
  strict_po_material_check?: boolean;
  auto_complete_walk_in_ready?: boolean;
  daily_po_quota?: number;
  po_quota_unlimited?: boolean;
  closed_weekdays?: number[];
  auto_close_national_holidays?: boolean;
  po_cutoff_time?: string | null;
  po_reservation_ttl_minutes?: number;
}

export interface UpdateOutletPayload extends Partial<CreateOutletPayload> {
  clear_coordinates?: boolean;
  clear_warehouse?: boolean;
  clear_cutoff_time?: boolean;
}

export interface UpdateOutletStatusPayload {
  is_open?: boolean;
  directory_opt_in?: boolean;
  strict_po_material_check?: boolean;
  auto_complete_walk_in_ready?: boolean;
  daily_po_quota?: number;
  po_quota_unlimited?: boolean;
  closed_weekdays?: number[];
  auto_close_national_holidays?: boolean;
  po_cutoff_time?: string | null;
  clear_cutoff_time?: boolean;
  po_reservation_ttl_minutes?: number;
}

export interface OutletWarehouseRef {
  id: string;
  outlet_id?: string | null;
  code: string;
  name: string;
  is_central_kitchen: boolean;
}

export interface OutletSubscriptionQuota {
  plan_code: string;
  plan_name: string;
  billing_mode: string;
  status: string;
  max_outlets: number;
  active_outlets: number;
}

export interface ListOutletsParams {
  page?: number;
  per_page?: number;
  search?: string;
  is_open?: boolean;
  city?: string;
  directory_opt_in?: boolean;
}

export function listOutlets(auth: TenantAuthOptions, params: ListOutletsParams = {}) {
  const qs = new URLSearchParams();
  qs.set("page", String(params.page ?? 1));
  qs.set("per_page", String(params.per_page ?? 100));
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.is_open !== undefined) qs.set("is_open", String(params.is_open));
  if (params.city?.trim()) qs.set("city", params.city.trim());
  if (params.directory_opt_in !== undefined) {
    qs.set("directory_opt_in", String(params.directory_opt_in));
  }
  return tenantRequest<OutletDto[]>(`/outlets?${qs.toString()}`, { method: "GET" }, auth);
}

export function getOutletDetail(auth: TenantAuthOptions, outletId: string) {
  return tenantRequest<OutletDetailDto>(`/outlets/${outletId}`, { method: "GET" }, auth);
}

export interface SuggestedOutletCodeDto {
  code: string;
  base_code: string;
  is_unique: boolean;
}

export function suggestOutletCode(
  auth: TenantAuthOptions,
  name: string,
  excludeId?: string,
) {
  const qs = new URLSearchParams({ name: name.trim() });
  if (excludeId) qs.set("exclude_id", excludeId);
  return tenantRequest<SuggestedOutletCodeDto>(
    `/outlets/suggest-code?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}

export function createOutlet(auth: TenantAuthOptions, payload: CreateOutletPayload) {
  return tenantRequest<OutletDto>(
    "/outlets",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateOutlet(
  auth: TenantAuthOptions,
  outletId: string,
  payload: UpdateOutletPayload,
) {
  return tenantRequest<OutletDto>(
    `/outlets/${outletId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateOutletStatus(
  auth: TenantAuthOptions,
  outletId: string,
  payload: UpdateOutletStatusPayload,
) {
  return tenantRequest<OutletDto>(
    `/outlets/${outletId}/status`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function rotateOutletQr(auth: TenantAuthOptions, outletId: string) {
  return tenantRequest<OutletDto>(
    `/outlets/${outletId}/rotate-qr`,
    { method: "POST" },
    auth,
  );
}

export function deleteOutlet(auth: TenantAuthOptions, outletId: string) {
  return tenantRequest<null>(`/outlets/${outletId}`, { method: "DELETE" }, auth);
}

export function listOutletWarehouses(auth: TenantAuthOptions) {
  return tenantRequest<OutletWarehouseRef[]>(
    "/masters/warehouses?page=1&per_page=100",
    { method: "GET" },
    auth,
  );
}

export function getOutletSubscriptionQuota(auth: TenantAuthOptions) {
  return tenantRequest<OutletSubscriptionQuota>(
    "/billing/subscription",
    { method: "GET" },
    auth,
  );
}
