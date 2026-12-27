import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type ProductionBatchStatus =
  | "PLANNED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED_WRITTEN_OFF"
  | "CANCELLED";

export interface ProductionBatchDto {
  id: string;
  batch_code: string;
  outlet_id: string;
  outlet_name: string;
  recipe_id: string;
  recipe_name: string;
  output_item_name: string;
  output_sku: string;
  base_unit_code: string;
  image_url?: string | null;
  multiplier: string;
  expected_yield_qty: string;
  actual_yield_qty?: string | null;
  total_actual_material_cost: string;
  unit_direct_cogs: string;
  waste_spoilage_expense: string;
  waste_reason_id?: string | null;
  waste_reason_name?: string | null;
  status: ProductionBatchStatus;
  output_lot_id?: string | null;
  output_lot_code?: string | null;
  notes?: string | null;
  linked_order_count: number;
  created_at: string;
  completed_at?: string | null;
}

export interface BatchLinkedOrderDto {
  id: string;
  order_id: string;
  order_no: string;
  order_status: string;
  pickup_date?: string | null;
  order_item_id: string;
  variant_name: string;
  allocated_qty: string;
}

export interface BatchSubstitutionDto {
  group_or_sku: string;
  replacement_item_id: string;
  replacement_item_name: string;
  replacement_sku: string;
}

export interface ProductionBatchDetailDto extends ProductionBatchDto {
  linked_orders: BatchLinkedOrderDto[];
  substitutions: BatchSubstitutionDto[];
}

export interface BatchStockCheckDto {
  all_sufficient: boolean;
  has_expired_lots: boolean;
  items: {
    inventory_item_id: string;
    sku_code: string;
    item_name: string;
    base_unit_code: string;
    required_qty: string;
    available_non_expired_qty: string;
    expired_qty: string;
    has_expired_lot: boolean;
    status: "CUKUP" | "BELI";
  }[];
}

export interface MaterialShortageDto {
  source_warehouse_id: string | null;
  source_warehouse_name: string;
  is_all_outlets?: boolean;
  outlet_count?: number;
  expiry_cutoff_date: string;
  in_production_order_count: number;
  items: {
    inventory_item_id: string;
    sku_code: string;
    item_name: string;
    base_unit_code: string;
    image_url?: string | null;
    confirmed_demand_qty: string;
    potential_demand_qty: string;
    eligible_stock_qty: string;
    expired_excluded_qty: string;
    has_expired_stock_excluded: boolean;
    shortage_qty: string;
    status: "CUKUP" | "BELI";
  }[];
}

export function createIdempotencyKey(prefix = "web"): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${rand}`;
}

export function listProductionBatches(
  auth: TenantAuthOptions,
  filters: { outletId?: string; status?: string; search?: string } = {},
) {
  const qs = new URLSearchParams({ page: "1", per_page: "50" });
  if (filters.outletId) qs.set("outlet_id", filters.outletId);
  if (filters.status) qs.set("status", filters.status);
  if (filters.search?.trim()) qs.set("search", filters.search.trim());
  return tenantRequest<ProductionBatchDto[]>(`/production/batches?${qs.toString()}`, { method: "GET" }, auth);
}

export function getProductionBatchDetail(auth: TenantAuthOptions, batchId: string) {
  return tenantRequest<ProductionBatchDetailDto>(`/production/batches/${batchId}`, { method: "GET" }, auth);
}

export function createProductionBatch(
  auth: TenantAuthOptions,
  payload: {
    outlet_id: string;
    recipe_id: string;
    multiplier: string;
    linked_orders?: { order_id: string; order_item_id: string; allocated_qty: string }[];
    substitution_map?: Record<string, string>;
    notes?: string | null;
  },
) {
  return tenantRequest<ProductionBatchDto>(
    "/production/batches",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function checkProductionBatchStock(auth: TenantAuthOptions, batchId: string) {
  return tenantRequest<BatchStockCheckDto>(
    `/production/batches/${batchId}/check-stock`,
    { method: "GET" },
    auth,
  );
}

export function startProductionBatch(auth: TenantAuthOptions, batchId: string) {
  return tenantRequest<ProductionBatchDto>(
    `/production/batches/${batchId}/start`,
    { method: "POST" },
    auth,
  );
}

export function cancelProductionBatch(auth: TenantAuthOptions, batchId: string) {
  return tenantRequest<ProductionBatchDto>(
    `/production/batches/${batchId}/cancel`,
    { method: "POST" },
    auth,
  );
}

export function completeProductionBatch(
  auth: TenantAuthOptions,
  batchId: string,
  payload: {
    actual_yield_qty: string;
    waste_reason_id?: string | null;
    output_expiry_date?: string | null;
    output_storage_location_id?: string | null;
    notes?: string | null;
  },
  idempotencyKey?: string,
) {
  return tenantRequest<ProductionBatchDto>(
    `/production/batches/${batchId}/complete`,
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey ?? createIdempotencyKey("batch") },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function getMaterialShortages(
  auth: TenantAuthOptions,
  outletId: string | null | undefined,
  dateFrom: string,
  dateTo: string,
) {
  const qs = new URLSearchParams({
    date_from: dateFrom,
    date_to: dateTo,
  });
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<MaterialShortageDto>(
    `/production/material-shortages?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}
