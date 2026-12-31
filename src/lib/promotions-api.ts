import { tenantRequest, type TenantAuthOptions } from "./api-client";
import type { components } from "@/types/api";

export type PromoType = components["schemas"]["PromotionDto"]["promo_type"];
export type PromoChannelScope = components["schemas"]["PromotionDto"]["channel_scope"];
export type PromoEffectiveStatus = components["schemas"]["PromotionDto"]["effective_status"];
export type BundleItemInput = components["schemas"]["BundleItemInput"];
export type BundleItemDto = components["schemas"]["BundleItemDto"];
export type PromotionRecord = components["schemas"]["PromotionDto"];
export type CreatePromotionPayload = components["schemas"]["PromotionRequest"];
export type UpdatePromotionPayload = components["schemas"]["UpdatePromotionRequest"];
export type PromotionSummary = components["schemas"]["PromotionSummaryDto"];
export type PromoUsageChartPoint = components["schemas"]["PromoUsageChartPointDto"];
export type PromoCodeCheck = components["schemas"]["PromoCodeCheckDto"];
export type PromotionRedemption = components["schemas"]["PromotionRedemptionDto"];
export type ReconcilePromotionsResult = components["schemas"]["ReconcilePromotionsDto"];
export type MarginPreviewRequest = components["schemas"]["MarginPreviewRequest"];
export type MarginPreviewSku = components["schemas"]["MarginPreviewSkuDto"];
export type RbacMatrix = components["schemas"]["RbacMatrixDto"];
export type UpdateRbacPoliciesRequest = components["schemas"]["UpdateRbacPoliciesRequest"];
export type MyPromoPermissions = components["schemas"]["MyPromoPermissionsDto"];

export interface ListPromotionsParams {
  page?: number;
  perPage?: number;
  isActive?: boolean;
  outletId?: string | null;
  search?: string;
  status?: PromoEffectiveStatus | "";
  channel?: PromoChannelScope | "";
  eligibleNow?: boolean;
}

export function listPromotions(auth: TenantAuthOptions, params?: ListPromotionsParams) {
  const qs = new URLSearchParams();
  qs.set("page", String(params?.page ?? 1));
  qs.set("per_page", String(params?.perPage ?? 50));
  if (typeof params?.isActive === "boolean") qs.set("is_active", String(params.isActive));
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  if (params?.status) qs.set("status", params.status);
  if (params?.channel) qs.set("channel", params.channel);
  if (params?.eligibleNow) qs.set("eligible_now", "true");
  return tenantRequest<PromotionRecord[]>(`/promotions?${qs.toString()}`, { method: "GET" }, auth);
}

export function getPromotion(auth: TenantAuthOptions, promotionId: string) {
  return tenantRequest<PromotionRecord>(`/promotions/${promotionId}`, { method: "GET" }, auth);
}

export function getPromotionSummary(auth: TenantAuthOptions, outletId?: string | null) {
  const qs = outletId ? `?outlet_id=${encodeURIComponent(outletId)}` : "";
  return tenantRequest<PromotionSummary>(`/promotions/summary${qs}`, { method: "GET" }, auth);
}

export function checkPromoCode(auth: TenantAuthOptions, code: string, excludeId?: string) {
  const qs = new URLSearchParams({ code });
  if (excludeId) qs.set("exclude_id", excludeId);
  return tenantRequest<PromoCodeCheck>(`/promotions/check-code?${qs.toString()}`, { method: "GET" }, auth);
}

export function createPromotion(auth: TenantAuthOptions, payload: CreatePromotionPayload) {
  return tenantRequest<PromotionRecord>("/promotions", { method: "POST", body: JSON.stringify(payload) }, auth);
}

export function updatePromotion(auth: TenantAuthOptions, promotionId: string, payload: UpdatePromotionPayload) {
  return tenantRequest<PromotionRecord>(
    `/promotions/${promotionId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function togglePromotionActive(auth: TenantAuthOptions, promotionId: string, isActive: boolean) {
  return updatePromotion(auth, promotionId, { is_active: isActive });
}

export function deletePromotion(auth: TenantAuthOptions, promotionId: string) {
  return tenantRequest<{ deleted: boolean }>(`/promotions/${promotionId}`, { method: "DELETE" }, auth);
}

export function listPromotionRedemptions(auth: TenantAuthOptions, promotionId: string) {
  return tenantRequest<PromotionRedemption[]>(
    `/promotions/${promotionId}/redemptions`,
    { method: "GET" },
    auth,
  );
}

export function reconcilePromotions(auth: TenantAuthOptions) {
  return tenantRequest<ReconcilePromotionsResult>("/promotions/reconcile", { method: "POST" }, auth);
}

export function previewPromotionMargin(auth: TenantAuthOptions, payload: MarginPreviewRequest) {
  return tenantRequest<MarginPreviewSku[]>(
    "/promotions/preview-margin",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function getRbacMatrix(auth: TenantAuthOptions) {
  return tenantRequest<RbacMatrix>("/settings/rbac", { method: "GET" }, auth);
}

export function updateRbacMatrix(auth: TenantAuthOptions, payload: UpdateRbacPoliciesRequest) {
  return tenantRequest<RbacMatrix>("/settings/rbac", { method: "PUT", body: JSON.stringify(payload) }, auth);
}

export function getMyRbacPermissions(auth: TenantAuthOptions) {
  return tenantRequest<MyPromoPermissions>("/settings/rbac/me", { method: "GET" }, auth);
}
