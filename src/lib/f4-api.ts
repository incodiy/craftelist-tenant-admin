import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { components } from "../types/api";
import { createIdempotencyKey } from "./f4-production-api";

export * from "./f4-production-api";

export type PurchasePaymentStatus = "LUNAS" | "PARTIAL" | "TEMPO";
export type WriteOffSourceContext = "EXPIRED" | "DAMAGED_RETURN" | "SPOILAGE" | "MANUAL";

export type PurchaseOrderItemInput = components["schemas"]["PurchaseOrderItemInput"];
export type CreatePurchasePayload = components["schemas"]["CreatePurchaseRequest"];
export type PurchaseItemPreviewDto = components["schemas"]["PurchaseItemPreviewDto"];
export type PurchaseOrderDto = components["schemas"]["PurchaseOrderDto"];
export type PurchaseSummaryDto = components["schemas"]["PurchaseSummaryDto"];
export type PurchaseOrderDetailItemDto = components["schemas"]["PurchaseOrderDetailItemDto"];
export type PurchaseSupplierInfoDto = components["schemas"]["PurchaseSupplierInfoDto"];
export type PurchasePaymentHistoryDto = components["schemas"]["PurchasePaymentHistoryDto"];
export type PurchaseOrderDetailDto = components["schemas"]["PurchaseOrderDetailDto"];
export type InventoryLotDto = components["schemas"]["InventoryLotDto"];
export type InventoryLotSummaryDto = components["schemas"]["InventoryLotSummaryDto"];
export type LotMovementItemDto = components["schemas"]["LotMovementItemDto"];
export type LotWriteOffHistoryDto = components["schemas"]["LotWriteOffHistoryDto"];
export type InventoryLotDetailDto = components["schemas"]["InventoryLotDetailDto"];
export type LotWriteOffPayload = components["schemas"]["LotWriteOffRequest"];
export type LotWriteOffDto = components["schemas"]["LotWriteOffDto"];
export type InventoryAlertsDto = components["schemas"]["InventoryAlertsEnvelope"]["data"];
export type InventoryAlertItemDto = InventoryAlertsDto["alerts"][number];

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export interface ListPurchasesFilters {
  page?: number;
  perPage?: number;
  outletId?: string;
  search?: string;
  paymentStatus?: string;
  supplierId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function listPurchases(
  auth: TenantAuthOptions,
  outletIdOrFilters?: string | ListPurchasesFilters,
) {
  const f: ListPurchasesFilters =
    typeof outletIdOrFilters === "string"
      ? { outletId: outletIdOrFilters }
      : (outletIdOrFilters ?? {});
  const qs = buildQuery({
    page: f.page ?? 1,
    per_page: f.perPage ?? 50,
    outlet_id: f.outletId,
    search: f.search,
    payment_status: f.paymentStatus,
    supplier_id: f.supplierId,
    date_from: f.dateFrom,
    date_to: f.dateTo,
  });
  return tenantRequest<PurchaseOrderDto[]>(`/purchases${qs}`, { method: "GET" }, auth);
}

export function getPurchasesSummary(auth: TenantAuthOptions, outletId?: string) {
  const qs = buildQuery({ outlet_id: outletId });
  return tenantRequest<PurchaseSummaryDto>(`/purchases/summary${qs}`, { method: "GET" }, auth);
}

export function getPurchaseDetail(auth: TenantAuthOptions, purchaseId: string) {
  return tenantRequest<PurchaseOrderDetailDto>(`/purchases/${purchaseId}`, { method: "GET" }, auth);
}

export function getInventoryLotDetail(auth: TenantAuthOptions, lotId: string) {
  return tenantRequest<InventoryLotDetailDto>(
    `/inventory/lots/${lotId}/movements`,
    { method: "GET" },
    auth,
  );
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

export interface ListInventoryLotsFilters {
  page?: number;
  perPage?: number;
  outletId?: string;
  warehouseId?: string;
  storageLocationId?: string;
  itemId?: string;
  sourceType?: string;
  status?: "active" | "expiring" | "expired" | "empty" | "conflict";
  search?: string;
  hideEmpty?: boolean;
  expiringWithinDays?: number;
}

export function listInventoryLots(
  auth: TenantAuthOptions,
  filters: ListInventoryLotsFilters = {},
) {
  const qs = buildQuery({
    page: filters.page ?? 1,
    per_page: filters.perPage ?? 100,
    outlet_id: filters.outletId,
    warehouse_id: filters.warehouseId,
    storage_location_id: filters.storageLocationId,
    item_id: filters.itemId,
    source_type: filters.sourceType,
    status: filters.status,
    search: filters.search,
    hide_empty: filters.hideEmpty ? "true" : undefined,
    expiring_within_days:
      typeof filters.expiringWithinDays === "number" && filters.expiringWithinDays >= 0
        ? filters.expiringWithinDays
        : undefined,
  });
  return tenantRequest<InventoryLotDto[]>(`/inventory/lots${qs}`, { method: "GET" }, auth);
}

export function getInventoryLotsSummary(auth: TenantAuthOptions, outletId?: string) {
  const qs = buildQuery({ outlet_id: outletId });
  return tenantRequest<InventoryLotSummaryDto>(
    `/inventory/lots/summary${qs}`,
    { method: "GET" },
    auth,
  );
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
  const qs = buildQuery({ outlet_id: outletId });
  return tenantRequest<InventoryAlertsDto>(`/inventory/alerts${qs}`, { method: "GET" }, auth);
}
