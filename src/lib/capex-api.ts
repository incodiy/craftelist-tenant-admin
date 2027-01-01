import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { components } from "@/types/api";

export type CapexAssetDto = components["schemas"]["CapexDto"];
export type CapexCategoryDto = components["schemas"]["CapexCategoryDto"];
export type CapexSummaryDto = components["schemas"]["CapexSummaryDto"];
export type CapexCodeCheckDto = components["schemas"]["CapexCodeCheckDto"];
export type CapexScheduleItemDto = components["schemas"]["CapexScheduleItemDto"];
export type DepreciationPreviewDto = components["schemas"]["DepreciationPreviewDto"];
export type CreateCapexPayload = components["schemas"]["CapexRequest"];
export type UpdateCapexPayload = components["schemas"]["UpdateCapexRequest"];
export type CreateCapexCategoryPayload = components["schemas"]["CreateCapexCategoryRequest"];
export type UpdateCapexCategoryPayload = components["schemas"]["UpdateCapexCategoryRequest"];
export type ChangeCapexStatusPayload = components["schemas"]["ChangeCapexStatusRequest"];
export type DisposeCapexPayload = components["schemas"]["DisposeCapexRequest"];

export interface CapexListParams {
  page?: number;
  per_page?: number;
  outlet_id?: string;
  category_id?: string;
  status?: string;
  roi_status?: string;
  search?: string;
  date_from?: string;
  date_to?: string;
  include_disposed?: boolean;
}

export function getCapexSummary(auth: TenantAuthOptions, outletId?: string) {
  const qs = new URLSearchParams();
  if (outletId) qs.set("outlet_id", outletId);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return tenantRequest<CapexSummaryDto>(`/finance/capex/summary${suffix}`, { method: "GET" }, auth);
}

export function listCapexAssets(auth: TenantAuthOptions, params: CapexListParams = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.per_page) qs.set("per_page", String(params.per_page));
  if (params.outlet_id) qs.set("outlet_id", params.outlet_id);
  if (params.category_id) qs.set("category_id", params.category_id);
  if (params.status) qs.set("status", params.status);
  if (params.roi_status) qs.set("roi_status", params.roi_status);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.date_from) qs.set("date_from", params.date_from);
  if (params.date_to) qs.set("date_to", params.date_to);
  if (params.include_disposed) qs.set("include_disposed", "true");
  return tenantRequest<CapexAssetDto[]>(`/finance/capex?${qs.toString()}`, { method: "GET" }, auth);
}

export function getCapexDetail(auth: TenantAuthOptions, capexId: string) {
  return tenantRequest<CapexAssetDto>(`/finance/capex/${capexId}`, { method: "GET" }, auth);
}

export function getCapexSchedule(auth: TenantAuthOptions, capexId: string) {
  return tenantRequest<CapexScheduleItemDto[]>(`/finance/capex/${capexId}/schedule`, { method: "GET" }, auth);
}

export function checkCapexCode(
  auth: TenantAuthOptions,
  params: { code?: string; prefix?: string; exclude_id?: string },
) {
  const qs = new URLSearchParams();
  if (params.code?.trim()) qs.set("code", params.code.trim());
  if (params.prefix?.trim()) qs.set("prefix", params.prefix.trim());
  if (params.exclude_id) qs.set("exclude_id", params.exclude_id);
  return tenantRequest<CapexCodeCheckDto>(`/finance/capex/check-code?${qs.toString()}`, { method: "GET" }, auth);
}

export function previewCapexDepreciation(
  auth: TenantAuthOptions,
  periodYear: number,
  periodMonth: number,
) {
  const qs = new URLSearchParams({
    period_year: String(periodYear),
    period_month: String(periodMonth),
  });
  return tenantRequest<DepreciationPreviewDto>(
    `/finance/capex/depreciation-preview?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}

export function createCapexAsset(
  auth: TenantAuthOptions,
  payload: CreateCapexPayload,
  idempotencyKey: string,
) {
  return tenantRequest<CapexAssetDto>(
    "/finance/capex",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function updateCapexAsset(
  auth: TenantAuthOptions,
  capexId: string,
  payload: UpdateCapexPayload,
) {
  return tenantRequest<CapexAssetDto>(
    `/finance/capex/${capexId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function changeCapexStatus(
  auth: TenantAuthOptions,
  capexId: string,
  payload: ChangeCapexStatusPayload,
) {
  return tenantRequest<CapexAssetDto>(
    `/finance/capex/${capexId}/status`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function disposeCapexAsset(
  auth: TenantAuthOptions,
  capexId: string,
  payload: DisposeCapexPayload,
) {
  return tenantRequest<CapexAssetDto>(
    `/finance/capex/${capexId}/dispose`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteCapexAsset(auth: TenantAuthOptions, capexId: string) {
  return tenantRequest<{ deleted: boolean; cash_entry_reversed?: boolean }>(
    `/finance/capex/${capexId}`,
    { method: "DELETE" },
    auth,
  );
}

export function getCapexProofUrl(auth: TenantAuthOptions, capexId: string) {
  return tenantRequest<{ asset_id: string; signed_url: string; expires_in_seconds: number }>(
    `/finance/capex/${capexId}/proof-url`,
    { method: "GET" },
    auth,
  );
}

export function listCapexCategories(auth: TenantAuthOptions, includeInactive = false) {
  const qs = includeInactive ? "?include_inactive=true" : "";
  return tenantRequest<CapexCategoryDto[]>(`/finance/capex-categories${qs}`, { method: "GET" }, auth);
}

export function createCapexCategory(auth: TenantAuthOptions, payload: CreateCapexCategoryPayload) {
  return tenantRequest<CapexCategoryDto>(
    "/finance/capex-categories",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateCapexCategory(
  auth: TenantAuthOptions,
  catId: string,
  payload: UpdateCapexCategoryPayload,
) {
  return tenantRequest<CapexCategoryDto>(
    `/finance/capex-categories/${catId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteCapexCategory(auth: TenantAuthOptions, catId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/finance/capex-categories/${catId}`,
    { method: "DELETE" },
    auth,
  );
}

export async function uploadCapexProofToStorage(
  auth: TenantAuthOptions,
  file: File,
): Promise<string> {
  const presign = await tenantRequest<{ asset_id: string; upload_url: string }>(
    "/assets/presign-upload",
    {
      method: "POST",
      body: JSON.stringify({
        asset_kind: "CASH_RECEIPT",
        file_name: file.name,
        mime_type: file.type || "image/jpeg",
        size_bytes: file.size,
      }),
    },
    auth,
  );
  const putRes = await fetch(presign.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": file.type || "image/jpeg" },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error("Gagal mengunggah bukti pembelian ke penyimpanan privat.");
  }
  return presign.data.asset_id;
}
