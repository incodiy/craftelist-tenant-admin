import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type MasterSlug =
  | "warehouses"
  | "storage-locations"
  | "categories"
  | "units"
  | "unit-conversions"
  | "suppliers"
  | "waste-reasons"
  | "payment-methods"
  | "expense-categories"
  | "delivery-zones";

export interface MasterRecord {
  id: string;
  [key: string]: unknown;
}

export interface SupplierDto extends MasterRecord {
  id: string;
  code: string;
  name: string;
  contact_name?: string | null;
  phone?: string | null;
  address?: string | null;
  default_payment_terms_days: number;
}

export interface PaymentMethodDto extends MasterRecord {
  id: string;
  code: string;
  name: string;
  channel_type: string;
  is_offline_allowed: boolean;
  requires_manual_verification: boolean;
  account_number?: string | null;
  account_holder?: string | null;
  static_qris_asset_id?: string | null;
  static_qris_public_url?: string | null;
  is_active: boolean;
}

export function listMasterRecords<T extends MasterRecord = MasterRecord>(
  auth: TenantAuthOptions,
  slug: MasterSlug,
  opts: { page?: number; perPage?: number; search?: string } = {},
) {
  const qs = new URLSearchParams();
  qs.set("page", String(opts.page ?? 1));
  qs.set("per_page", String(opts.perPage ?? 100));
  if (opts.search?.trim()) qs.set("search", opts.search.trim());
  return tenantRequest<T[]>(`/masters/${slug}?${qs.toString()}`, { method: "GET" }, auth);
}

export function getSupplierDetail(auth: TenantAuthOptions, id: string) {
  return tenantRequest<SupplierDto>(`/masters/suppliers/${id}`, { method: "GET" }, auth);
}

export function getPaymentMethodDetail(auth: TenantAuthOptions, id: string) {
  return tenantRequest<PaymentMethodDto>(`/masters/payment-methods/${id}`, { method: "GET" }, auth);
}

export function createMasterRecord<T extends MasterRecord = MasterRecord>(
  auth: TenantAuthOptions,
  slug: MasterSlug,
  payload: Record<string, unknown>,
) {
  return tenantRequest<T>(
    `/masters/${slug}`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateMasterRecord<T extends MasterRecord = MasterRecord>(
  auth: TenantAuthOptions,
  slug: MasterSlug,
  id: string,
  payload: Record<string, unknown>,
) {
  return tenantRequest<T>(
    `/masters/${slug}/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteMasterRecord(
  auth: TenantAuthOptions,
  slug: MasterSlug,
  id: string,
) {
  return tenantRequest<null>(`/masters/${slug}/${id}`, { method: "DELETE" }, auth);
}
