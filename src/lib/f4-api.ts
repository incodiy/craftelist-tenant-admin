import { tenantRequest, type TenantAuthOptions } from "./api-client";
import { createIdempotencyKey } from "./f4-production-api";

export * from "./f4-production-api";

export type PurchasePaymentStatus = "LUNAS" | "PARTIAL" | "TEMPO";
export type WriteOffSourceContext = "EXPIRED" | "DAMAGED_RETURN" | "SPOILAGE" | "MANUAL";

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

export interface PurchaseItemPreviewDto {
  inventory_item_id: string;
  sku_code: string;
  item_name: string;
  item_type: string;
  base_unit_code: string;
  qty_base_received: string;
  image_url?: string | null;
}

export interface PurchaseOrderDto {
  id: string;
  po_number: string;
  outlet_id: string;
  outlet_name: string;
  supplier_id: string;
  supplier_code: string;
  supplier_name: string;
  supplier_phone?: string | null;
  purchase_date: string;
  total_amount: string;
  paid_amount: string;
  payment_status: PurchasePaymentStatus;
  due_date?: string | null;
  status: string;
  item_count: number;
  items_preview: PurchaseItemPreviewDto[];
}

export interface PurchaseOrderDetailItemDto {
  id: string;
  inventory_item_id: string;
  sku_code: string;
  item_name: string;
  item_type: string;
  base_unit_code: string;
  base_unit_name: string;
  purchase_unit_code?: string | null;
  image_url?: string | null;
  qty_purchased: string;
  qty_base_received: string;
  pack_price: string;
  actual_total_cost: string;
  actual_unit_cost: string;
  lot_code: string;
  expiry_date?: string | null;
  storage_location_id: string;
  storage_location_name: string;
  warehouse_name: string;
  update_reference_cost: boolean;
}

export interface PurchaseSupplierInfoDto {
  id: string;
  code: string;
  name: string;
  contact_name?: string | null;
  phone?: string | null;
  address?: string | null;
  default_payment_terms_days: number;
}

export interface PurchasePaymentHistoryDto {
  id: string;
  payment_method_id: string;
  payment_method_name: string;
  amount: string;
  paid_at: string;
  proof_asset_id?: string | null;
}

export interface PurchaseOrderDetailDto {
  id: string;
  po_number: string;
  outlet_id: string;
  outlet_name: string;
  outlet_code: string;
  purchase_date: string;
  due_date?: string | null;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
  payment_status: PurchasePaymentStatus;
  status: string;
  created_at: string;
  supplier: PurchaseSupplierInfoDto;
  items: PurchaseOrderDetailItemDto[];
  payments: PurchasePaymentHistoryDto[];
}

export interface InventoryLotDto {
  id: string;
  outlet_id: string;
  outlet_name: string;
  storage_location_id: string;
  storage_location_name: string;
  warehouse_name: string;
  temperature_zone?: string | null;
  inventory_item_id: string;
  item_sku: string;
  item_name: string;
  item_type: string;
  base_unit_code: string;
  base_unit_name: string;
  image_url?: string | null;
  lot_code: string;
  source_type: string;
  source_ref_id?: string | null;
  source_ref_code?: string | null;
  supplier_name?: string | null;
  produced_at?: string | null;
  expiry_date?: string | null;
  received_date?: string | null;
  qty_initial: string;
  qty_remaining: string;
  initial_total_value: string;
  remaining_value: string;
  actual_unit_cost: string;
  has_negative_conflict: boolean;
}

export interface LotMovementItemDto {
  id: string;
  movement_type: string;
  qty_delta: string;
  value_delta: string;
  ref_table: string;
  ref_id?: string | null;
  actor_name?: string | null;
  created_at: string;
}

export interface LotWriteOffHistoryDto {
  id: string;
  waste_reason_name: string;
  qty_written_off: string;
  value_written_off: string;
  source_context: string;
  notes?: string | null;
  created_at: string;
}

export interface InventoryLotDetailDto {
  id: string;
  lot_code: string;
  inventory_item_id: string;
  item_sku: string;
  item_name: string;
  item_type: string;
  base_unit_code: string;
  base_unit_name: string;
  image_url?: string | null;
  outlet_id: string;
  outlet_name: string;
  warehouse_name: string;
  storage_location_name: string;
  temperature_zone?: string | null;
  source_type: string;
  source_ref_id?: string | null;
  source_ref_code?: string | null;
  supplier_name?: string | null;
  produced_at?: string | null;
  expiry_date?: string | null;
  received_date?: string | null;
  qty_initial: string;
  qty_remaining: string;
  initial_total_value: string;
  remaining_value: string;
  actual_unit_cost: string;
  has_negative_conflict: boolean;
  created_at: string;
  movements: LotMovementItemDto[];
  write_offs: LotWriteOffHistoryDto[];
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
  sku_code?: string | null;
  item_name?: string | null;
  item_type?: string | null;
  base_unit_code?: string | null;
  image_url?: string | null;
  lot_code?: string | null;
  outlet_name?: string | null;
  current_qty?: string | null;
  threshold_qty?: string | null;
  expiry_date?: string | null;
  recommended_action?: string | null;
}

export interface InventoryAlertsDto {
  generated_at: string;
  alerts: InventoryAlertItemDto[];
}

export function listPurchases(auth: TenantAuthOptions, outletId?: string) {
  const qs = new URLSearchParams({ page: "1", per_page: "50" });
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<PurchaseOrderDto[]>(`/purchases?${qs.toString()}`, { method: "GET" }, auth);
}

export function getPurchaseDetail(auth: TenantAuthOptions, purchaseId: string) {
  return tenantRequest<PurchaseOrderDetailDto>(`/purchases/${purchaseId}`, { method: "GET" }, auth);
}

export function getInventoryLotDetail(auth: TenantAuthOptions, lotId: string) {
  return tenantRequest<InventoryLotDetailDto>(`/inventory/lots/${lotId}/movements`, { method: "GET" }, auth);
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
