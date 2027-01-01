import { tenantRequest, type ApiEnvelope } from "./api-client";
import type { components } from "../types/api";

export type StockOpnameDto = components["schemas"]["StockOpnameDto"];
export type StockOpnameLineDto = components["schemas"]["StockOpnameLineDto"];
export type StockOpnameSummaryDto = components["schemas"]["StockOpnameSummaryDto"];
export type CreateOpnameRequest = components["schemas"]["CreateOpnameRequest"];
export type UpdateOpnameRequest = components["schemas"]["UpdateOpnameRequest"];
export type PostOpnameRequest = components["schemas"]["PostOpnameRequest"];
export type WasteAnalyticsDto = components["schemas"]["WasteAnalyticsDto"];

export type StockTransferDto = components["schemas"]["StockTransferDto"];
export type StockTransferItemDto = components["schemas"]["StockTransferItemDto"];
export type StockTransferSummaryDto = components["schemas"]["StockTransferSummaryDto"];
export type CreateTransferRequest = components["schemas"]["CreateTransferRequest"];
export type UpdateTransferRequest = components["schemas"]["UpdateTransferRequest"];
export type ReceiveTransferRequest = components["schemas"]["ReceiveTransferRequest"];

export type SupplierPayableDto = components["schemas"]["SupplierPayableDto"];
export type SupplierPayablesSummaryDto = components["schemas"]["SupplierPayablesSummaryDto"];
export type SupplierPaymentDto = components["schemas"]["SupplierPaymentDto"];
export type SupplierPaymentRequest = components["schemas"]["SupplierPaymentRequest"];

export interface BasicRefItem {
  id: string;
  code?: string;
  name: string;
  outlet_id?: string;
  warehouse_id?: string;
  is_active?: boolean;
}

export interface LotRefItem {
  id: string;
  outlet_id: string;
  lot_code: string;
  qty_remaining: string;
  expiry_date?: string | null;
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export async function fetchInventoryRefs(): Promise<{
  outlets: BasicRefItem[];
  warehouses: BasicRefItem[];
  locations: BasicRefItem[];
  wasteReasons: BasicRefItem[];
  paymentMethods: BasicRefItem[];
}> {
  const [outlets, warehouses, locations, wasteReasons, paymentMethods] = await Promise.all([
    tenantRequest<BasicRefItem[]>("/outlets?per_page=100"),
    tenantRequest<BasicRefItem[]>("/masters/warehouses?per_page=100"),
    tenantRequest<BasicRefItem[]>("/masters/storage-locations?per_page=100"),
    tenantRequest<BasicRefItem[]>("/masters/waste-reasons?per_page=100"),
    tenantRequest<BasicRefItem[]>("/masters/payment-methods?per_page=100"),
  ]);
  return {
    outlets: outlets.data,
    warehouses: warehouses.data,
    locations: locations.data,
    wasteReasons: wasteReasons.data,
    paymentMethods: paymentMethods.data,
  };
}

export async function listStockOpnames(params: {
  page?: number;
  per_page?: number;
  outlet_id?: string;
  warehouse_id?: string;
  status?: string;
  search?: string;
} = {}): Promise<ApiEnvelope<StockOpnameDto[]>> {
  return tenantRequest<StockOpnameDto[]>(`/inventory/opnames${buildQuery(params)}`);
}

export async function getStockOpnamesSummary(
  outletId?: string,
): Promise<ApiEnvelope<StockOpnameSummaryDto>> {
  return tenantRequest<StockOpnameSummaryDto>(
    `/inventory/opnames/summary${buildQuery({ outlet_id: outletId })}`,
  );
}

export async function getStockOpname(opnameId: string): Promise<ApiEnvelope<StockOpnameDto>> {
  return tenantRequest<StockOpnameDto>(`/inventory/opnames/${opnameId}`);
}

export async function createStockOpname(
  body: CreateOpnameRequest,
): Promise<ApiEnvelope<StockOpnameDto>> {
  return tenantRequest<StockOpnameDto>("/inventory/opnames", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateStockOpname(
  opnameId: string,
  body: UpdateOpnameRequest,
): Promise<ApiEnvelope<StockOpnameDto>> {
  return tenantRequest<StockOpnameDto>(`/inventory/opnames/${opnameId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function cancelStockOpname(opnameId: string): Promise<ApiEnvelope<StockOpnameDto>> {
  return tenantRequest<StockOpnameDto>(`/inventory/opnames/${opnameId}`, {
    method: "DELETE",
  });
}

export async function postStockOpname(
  opnameId: string,
  opts: string | { idempotencyKey?: string; acceptDrift?: boolean } = {},
): Promise<ApiEnvelope<StockOpnameDto>> {
  const normalized = typeof opts === "string" ? { idempotencyKey: opts } : opts;
  const key = normalized.idempotencyKey ?? `opn-post-${crypto.randomUUID()}`;
  const init: RequestInit = {
    method: "POST",
    headers: { "Idempotency-Key": key },
  };
  if (normalized.acceptDrift) {
    init.body = JSON.stringify({ accept_drift: true });
  }
  return tenantRequest<StockOpnameDto>(`/inventory/opnames/${opnameId}/post`, init);
}

export async function getWasteAnalytics(params: {
  date_from: string;
  date_to: string;
  outlet_id?: string;
}): Promise<ApiEnvelope<WasteAnalyticsDto>> {
  return tenantRequest<WasteAnalyticsDto>(`/inventory/waste-analytics${buildQuery(params)}`);
}

export async function listStockTransfers(params: {
  page?: number;
  per_page?: number;
  outlet_id?: string;
  status?: string;
  search?: string;
} = {}): Promise<ApiEnvelope<StockTransferDto[]>> {
  return tenantRequest<StockTransferDto[]>(`/inventory/transfers${buildQuery(params)}`);
}

export async function getStockTransfersSummary(
  outletId?: string,
): Promise<ApiEnvelope<StockTransferSummaryDto>> {
  return tenantRequest<StockTransferSummaryDto>(
    `/inventory/transfers/summary${buildQuery({ outlet_id: outletId })}`,
  );
}

export async function getStockTransfer(transferId: string): Promise<ApiEnvelope<StockTransferDto>> {
  return tenantRequest<StockTransferDto>(`/inventory/transfers/${transferId}`);
}

export async function createStockTransfer(
  body: CreateTransferRequest,
): Promise<ApiEnvelope<StockTransferDto>> {
  return tenantRequest<StockTransferDto>("/inventory/transfers", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateStockTransfer(
  transferId: string,
  body: UpdateTransferRequest,
): Promise<ApiEnvelope<StockTransferDto>> {
  return tenantRequest<StockTransferDto>(`/inventory/transfers/${transferId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function cancelStockTransfer(
  transferId: string,
  idempotencyKey?: string,
): Promise<ApiEnvelope<StockTransferDto>> {
  const key = idempotencyKey ?? `trf-cancel-${crypto.randomUUID()}`;
  return tenantRequest<StockTransferDto>(`/inventory/transfers/${transferId}`, {
    method: "DELETE",
    headers: { "Idempotency-Key": key },
  });
}

export async function shipStockTransfer(
  transferId: string,
  idempotencyKey?: string,
): Promise<ApiEnvelope<StockTransferDto>> {
  const key = idempotencyKey ?? `trf-ship-${crypto.randomUUID()}`;
  return tenantRequest<StockTransferDto>(`/inventory/transfers/${transferId}/ship`, {
    method: "POST",
    headers: { "Idempotency-Key": key },
  });
}

export async function receiveStockTransfer(
  transferId: string,
  body: ReceiveTransferRequest,
  idempotencyKey?: string,
): Promise<ApiEnvelope<StockTransferDto>> {
  const key = idempotencyKey ?? `trf-rec-${crypto.randomUUID()}`;
  return tenantRequest<StockTransferDto>(`/inventory/transfers/${transferId}/receive`, {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify(body),
  });
}

export async function listSupplierPayables(params: {
  page?: number;
  per_page?: number;
  outlet_id?: string;
  supplier_id?: string;
  search?: string;
  overdue_only?: boolean;
  include_settled?: boolean;
  aging_bucket?: string;
  due_from?: string;
  due_to?: string;
} = {}): Promise<ApiEnvelope<SupplierPayableDto[]>> {
  return tenantRequest<SupplierPayableDto[]>(`/purchases/payables${buildQuery(params)}`);
}

export async function getSupplierPayablesSummary(
  outletId?: string,
): Promise<ApiEnvelope<SupplierPayablesSummaryDto>> {
  return tenantRequest<SupplierPayablesSummaryDto>(
    `/purchases/payables/summary${buildQuery({ outlet_id: outletId })}`,
  );
}

export async function listSupplierPayments(
  purchaseId: string,
): Promise<ApiEnvelope<SupplierPaymentDto[]>> {
  return tenantRequest<SupplierPaymentDto[]>(`/purchases/${purchaseId}/payments`);
}

export async function recordSupplierPayment(
  purchaseId: string,
  body: SupplierPaymentRequest,
  idempotencyKey?: string,
): Promise<ApiEnvelope<SupplierPaymentDto>> {
  const key = idempotencyKey ?? `sup-pay-${crypto.randomUUID()}`;
  return tenantRequest<SupplierPaymentDto>(`/purchases/${purchaseId}/payments`, {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify(body),
  });
}
