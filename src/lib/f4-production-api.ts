import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { components } from "../types/api";

export type ProductionBatchStatus = components["schemas"]["ProductionBatchDto"]["status"];
export type ProductionBatchDto = components["schemas"]["ProductionBatchDto"];
export type ProductionBatchSummaryDto = components["schemas"]["ProductionBatchSummaryDto"];
export type ProductionBatchDetailDto = components["schemas"]["ProductionBatchDetailDto"];
export type BatchLinkedOrderDto = components["schemas"]["BatchLinkedOrderDto"];
export type BatchSubstitutionDto = components["schemas"]["BatchSubstitutionDto"];
export type BatchMovementDto = components["schemas"]["BatchMovementDto"];
export type BatchSubCandidateDto = components["schemas"]["BatchSubCandidateDto"];
export type BatchStockCheckDto = components["schemas"]["BatchStockCheckEnvelope"]["data"];
export type BatchStockItemDto = BatchStockCheckDto["items"][number];
export type MaterialShortageDto = components["schemas"]["MaterialShortageEnvelope"]["data"];
export type MaterialShortageItemDto = MaterialShortageDto["items"][number];
export type ShortageContributingOrderDto = components["schemas"]["ShortageContributingOrderDto"];
export type ProductionRecipeContextDto = components["schemas"]["ProductionRecipeContextDto"];
export type ProductionRecipeIngContextDto = components["schemas"]["ProductionRecipeIngContextDto"];
export type ProductionLinkablePoDto = components["schemas"]["ProductionLinkablePoDto"];
export type CreateProductionBatchPayload = components["schemas"]["CreateProductionBatchRequest"];
export type UpdateProductionBatchPayload = components["schemas"]["UpdateProductionBatchRequest"];
export type CompleteProductionBatchPayload = components["schemas"]["CompleteProductionBatchRequest"];

export function createIdempotencyKey(prefix = "web"): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${rand}`;
}

export interface ListBatchesFilters {
  page?: number;
  perPage?: number;
  outletId?: string;
  status?: string;
  search?: string;
}

export function listProductionBatches(
  auth: TenantAuthOptions,
  filters: ListBatchesFilters = {},
) {
  const qs = new URLSearchParams({
    page: String(filters.page ?? 1),
    per_page: String(filters.perPage ?? 20),
  });
  if (filters.outletId) qs.set("outlet_id", filters.outletId);
  if (filters.status) qs.set("status", filters.status);
  if (filters.search?.trim()) qs.set("search", filters.search.trim());
  return tenantRequest<ProductionBatchDto[]>(`/production/batches?${qs.toString()}`, { method: "GET" }, auth);
}

export function getProductionBatchSummary(auth: TenantAuthOptions, outletId?: string) {
  const qs = new URLSearchParams();
  if (outletId) qs.set("outlet_id", outletId);
  const q = qs.toString();
  return tenantRequest<ProductionBatchSummaryDto>(
    `/production/batches/summary${q ? `?${q}` : ""}`,
    { method: "GET" },
    auth,
  );
}

export function getProductionRecipeContext(
  auth: TenantAuthOptions,
  recipeId: string,
  outletId: string,
  excludeBatchId?: string,
) {
  const qs = new URLSearchParams({ outlet_id: outletId });
  if (excludeBatchId) qs.set("exclude_batch_id", excludeBatchId);
  return tenantRequest<ProductionRecipeContextDto>(
    `/production/recipes/${recipeId}/context?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}

export function getProductionBatchDetail(auth: TenantAuthOptions, batchId: string) {
  return tenantRequest<ProductionBatchDetailDto>(`/production/batches/${batchId}`, { method: "GET" }, auth);
}

export function createProductionBatch(
  auth: TenantAuthOptions,
  payload: CreateProductionBatchPayload,
  idempotencyKey?: string,
) {
  return tenantRequest<ProductionBatchDto>(
    "/production/batches",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey ?? createIdempotencyKey("batch-create") },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function updateProductionBatch(
  auth: TenantAuthOptions,
  batchId: string,
  payload: UpdateProductionBatchPayload,
) {
  return tenantRequest<ProductionBatchDto>(
    `/production/batches/${batchId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteProductionBatch(auth: TenantAuthOptions, batchId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/production/batches/${batchId}`,
    { method: "DELETE" },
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
  payload: CompleteProductionBatchPayload,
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
