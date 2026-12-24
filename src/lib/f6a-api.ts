import { tenantRequest, type ApiEnvelope } from "./api-client";
import type { components } from "../types/api";

export type StockOpnameDto = components["schemas"]["StockOpnameDto"];
export type CreateOpnameRequest = components["schemas"]["CreateOpnameRequest"];
export type WasteAnalyticsDto = components["schemas"]["WasteAnalyticsDto"];

export type StockTransferDto = components["schemas"]["StockTransferDto"];
export type CreateTransferRequest = components["schemas"]["CreateTransferRequest"];
export type ReceiveTransferRequest = components["schemas"]["ReceiveTransferRequest"];

export type SupplierPayableDto = components["schemas"]["SupplierPayableDto"];
export type SupplierPaymentDto = components["schemas"]["SupplierPaymentDto"];
export type SupplierPaymentRequest = components["schemas"]["SupplierPaymentRequest"];

export interface BasicRefItem {
  id: string;
  code?: string;
  name: string;
  outlet_id?: string;
  warehouse_id?: string;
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
  lots: LotRefItem[];
}> {
  const [outlets, warehouses, locations, wasteReasons, paymentMethods, lots] =
    await Promise.all([
      tenantRequest<BasicRefItem[]>("/outlets?per_page=100"),
      tenantRequest<BasicRefItem[]>("/masters/warehouses?per_page=100"),
      tenantRequest<BasicRefItem[]>("/masters/storage-locations?per_page=100"),
      tenantRequest<BasicRefItem[]>("/masters/waste-reasons?per_page=100"),
      tenantRequest<BasicRefItem[]>("/masters/payment-methods?per_page=100"),
      tenantRequest<LotRefItem[]>("/inventory/lots?per_page=100"),
    ]);
  return {
    outlets: outlets.data,
    warehouses: warehouses.data,
    locations: locations.data,
    wasteReasons: wasteReasons.data,
    paymentMethods: paymentMethods.data,
    lots: lots.data,
  };
}

export async function listStockOpnames(params: {
  page?: number;
  per_page?: number;
  outlet_id?: string;
} = {}): Promise<ApiEnvelope<StockOpnameDto[]>> {
  return tenantRequest<StockOpnameDto[]>(`/inventory/opnames${buildQuery(params)}`);
}

export async function createStockOpname(
  body: CreateOpnameRequest,
): Promise<ApiEnvelope<StockOpnameDto>> {
  return tenantRequest<StockOpnameDto>("/inventory/opnames", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function postStockOpname(
  opnameId: string,
  idempotencyKey?: string,
): Promise<ApiEnvelope<StockOpnameDto>> {
  const key = idempotencyKey ?? `opn-post-${crypto.randomUUID()}`;
  return tenantRequest<StockOpnameDto>(`/inventory/opnames/${opnameId}/post`, {
    method: "POST",
    headers: { "Idempotency-Key": key },
  });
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
} = {}): Promise<ApiEnvelope<StockTransferDto[]>> {
  return tenantRequest<StockTransferDto[]>(`/inventory/transfers${buildQuery(params)}`);
}

export async function createStockTransfer(
  body: CreateTransferRequest,
): Promise<ApiEnvelope<StockTransferDto>> {
  return tenantRequest<StockTransferDto>("/inventory/transfers", {
    method: "POST",
    body: JSON.stringify(body),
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
  include_settled?: boolean;
} = {}): Promise<ApiEnvelope<SupplierPayableDto[]>> {
  return tenantRequest<SupplierPayableDto[]>(`/purchases/payables${buildQuery(params)}`);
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
