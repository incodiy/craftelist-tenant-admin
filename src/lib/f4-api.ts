import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type PurchasePaymentStatus = "LUNAS" | "PARTIAL" | "TEMPO";
export type WriteOffSourceContext = "EXPIRED" | "DAMAGED_RETURN" | "SPOILAGE" | "MANUAL";
export type ProductionBatchStatus =
  | "PLANNED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED_WRITTEN_OFF"
  | "CANCELLED";

export interface PurchaseOrderItemInput {
  inventory_item_id: string;
  qty_purchased: string;
  qty_base_received: string;
  pack_price: string;
  actual_total_cost: string;
  update_reference_cost?: boolean;
  lot_code: string;
  expiry_date?: string | null;
  storage_location_id: string;
}

export interface CreatePurchasePayload {
  outlet_id: string;
  supplier_id: string;
  purchase_date: string;
  payment_status: PurchasePaymentStatus;
  paid_amount?: string;
  payment_method_id?: string | null;
  due_date?: string | null;
  items: PurchaseOrderItemInput[];
}

export interface PurchaseOrderDto {
  id: string;
  po_number: string;
  outlet_id: string;
  supplier_id: string;
  purchase_date: string;
  total_amount: string;
  paid_amount: string;
  payment_status: PurchasePaymentStatus;
  due_date?: string | null;
  status: string;
}

export interface InventoryLotDto {
  id: string;
  outlet_id: string;
  storage_location_id: string;
  inventory_item_id: string;
  item_sku: string;
  item_name: string;
  lot_code: string;
  source_type: string;
  expiry_date?: string | null;
  qty_remaining: string;
  remaining_value: string;
  actual_unit_cost: string;
  has_negative_conflict: boolean;
}

export interface LotWriteOffPayload {
  inventory_lot_id: string;
  waste_reason_id: string;
  qty_written_off: string;
  source_context: WriteOffSourceContext;
  notes?: string | null;
}

export interface LotWriteOffDto extends LotWriteOffPayload {
  id: string;
  value_written_off: string;
}

export interface InventoryAlertItemDto {
  category:
    | "LOW_STOCK"
    | "EXPIRING_SOON"
    | "EXPIRED_PENDING_WRITEOFF"
    | "PO_MATERIAL_SHORTAGE"
    | "OFFLINE_STOCK_CONFLICT"
    | "MARGIN_EROSION";
  severity: "INFO" | "WARN" | "CRITICAL";
  title: string;
  message: string;
  entity_id: string;
}

export interface InventoryAlertsDto {
  generated_at: string;
  alerts: InventoryAlertItemDto[];
}

export interface ProductionBatchDto {
  id: string;
  batch_code: string;
  outlet_id: string;
  recipe_id: string;
  multiplier: string;
  expected_yield_qty: string;
  actual_yield_qty?: string | null;
  total_actual_material_cost: string;
  unit_direct_cogs: string;
  waste_spoilage_expense: string;
  waste_reason_id?: string | null;
  status: ProductionBatchStatus;
  output_lot_id?: string | null;
}

export interface BatchStockCheckDto {
  all_sufficient: boolean;
  items: {
    inventory_item_id: string;
    item_name: string;
    required_qty: string;
    available_non_expired_qty: string;
    status: "CUKUP" | "BELI";
  }[];
}

export interface MaterialShortageDto {
  source_warehouse_id: string;
  items: {
    inventory_item_id: string;
    item_name: string;
    confirmed_demand_qty: string;
    potential_demand_qty: string;
    eligible_stock_qty: string;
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

export function listPurchases(auth: TenantAuthOptions) {
  return tenantRequest<PurchaseOrderDto[]>("/purchases?page=1&per_page=50", { method: "GET" }, auth);
}

export function createPurchase(
  auth: TenantAuthOptions,
  payload: CreatePurchasePayload,
  idempotencyKey?: string,
) {
  return tenantRequest<PurchaseOrderDto>(
    "/purchases",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey ?? createIdempotencyKey("po") },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function listInventoryLots(
  auth: TenantAuthOptions,
  filters: { outletId?: string; expiringWithinDays?: number } = {},
) {
  const qs = new URLSearchParams({ page: "1", per_page: "100" });
  if (filters.outletId) qs.set("outlet_id", filters.outletId);
  if (typeof filters.expiringWithinDays === "number" && filters.expiringWithinDays >= 0) {
    qs.set("expiring_within_days", String(filters.expiringWithinDays));
  }
  return tenantRequest<InventoryLotDto[]>(`/inventory/lots?${qs.toString()}`, { method: "GET" }, auth);
}

export function writeOffInventoryLot(
  auth: TenantAuthOptions,
  payload: LotWriteOffPayload,
  idempotencyKey?: string,
) {
  return tenantRequest<LotWriteOffDto>(
    "/inventory/lots/write-off",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey ?? createIdempotencyKey("wo") },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function getInventoryAlerts(auth: TenantAuthOptions, outletId?: string) {
  const qs = outletId ? `?outlet_id=${encodeURIComponent(outletId)}` : "";
  return tenantRequest<InventoryAlertsDto>(`/inventory/alerts${qs}`, { method: "GET" }, auth);
}

export function listProductionBatches(auth: TenantAuthOptions) {
  return tenantRequest<ProductionBatchDto[]>("/production/batches?page=1&per_page=50", { method: "GET" }, auth);
}

export function createProductionBatch(
  auth: TenantAuthOptions,
  payload: { outlet_id: string; recipe_id: string; multiplier: string },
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
  outletId: string,
  dateFrom: string,
  dateTo: string,
) {
  const qs = new URLSearchParams({
    outlet_id: outletId,
    date_from: dateFrom,
    date_to: dateTo,
  });
  return tenantRequest<MaterialShortageDto>(
    `/production/material-shortages?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}
