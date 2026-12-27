import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface CapexAsset {
  id: string;
  outlet_id: string | null;
  name: string;
  purchase_date: string;
  acquisition_cost: string;
  target_payback_months: number | null;
  notes: string | null;
  accumulated_net_profit: string;
  remaining_to_payback: string;
  payback_progress_pct: string;
  estimated_months_to_payback: string | null;
  is_paid_back: boolean;
}

export interface CreateCapexPayload {
  outlet_id?: string | null;
  name: string;
  purchase_date: string;
  acquisition_cost: string;
  target_payback_months?: number | null;
  notes?: string;
  record_cash_out?: boolean;
}

export {
  fetchOwnerCockpit,
  type CockpitAlertItem,
  type OutletCockpitSummary,
  type OwnerCockpitData,
  type TopSkuProfit,
} from "./cockpit-api";

export type PromoType = "PERCENT" | "FIXED_AMOUNT" | "BUNDLE";

export interface PromotionRecord {
  id: string;
  outlet_id?: string | null;
  outlet_name?: string | null;
  code: string;
  promo_type: PromoType;
  discount_value: string;
  min_order_amount: string;
  quota_total: number | null;
  quota_used: number;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
}

export interface CreatePromotionPayload {
  outlet_id?: string | null;
  code: string;
  promo_type: PromoType;
  discount_value: string;
  min_order_amount?: string;
  quota_total?: number | null;
  valid_from: string;
  valid_until: string;
  is_active?: boolean;
}

export interface UpdatePromotionPayload {
  outlet_id?: string | null;
  apply_all_outlets?: boolean;
  is_active?: boolean;
  quota_total?: number | null;
  discount_value?: string;
  min_order_amount?: string;
}

export function listCapexAssets(auth: TenantAuthOptions, outletId?: string) {
  const qs = new URLSearchParams({ per_page: "50" });
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<CapexAsset[]>(`/finance/capex?${qs.toString()}`, { method: "GET" }, auth);
}

export function createCapexAsset(
  auth: TenantAuthOptions,
  payload: CreateCapexPayload,
  idempotencyKey: string,
) {
  return tenantRequest<CapexAsset>(
    "/finance/capex",
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export interface UpdateCapexPayload {
  outlet_id?: string | null;
  name?: string;
  purchase_date?: string;
  acquisition_cost?: string;
  target_payback_months?: number | null;
  notes?: string;
}

export function updateCapexAsset(
  auth: TenantAuthOptions,
  capexId: string,
  payload: UpdateCapexPayload,
) {
  return tenantRequest<CapexAsset>(
    `/finance/capex/${capexId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteCapexAsset(auth: TenantAuthOptions, capexId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/finance/capex/${capexId}`,
    { method: "DELETE" },
    auth,
  );
}

export function listPromotions(auth: TenantAuthOptions, isActive?: boolean, outletId?: string | null) {
  const qs = new URLSearchParams({ per_page: "100" });
  if (typeof isActive === "boolean") qs.set("is_active", String(isActive));
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<PromotionRecord[]>(`/promotions?${qs.toString()}`, { method: "GET" }, auth);
}

export function createPromotion(auth: TenantAuthOptions, payload: CreatePromotionPayload) {
  return tenantRequest<PromotionRecord>(
    "/promotions",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updatePromotion(
  auth: TenantAuthOptions,
  promotionId: string,
  payload: UpdatePromotionPayload,
) {
  return tenantRequest<PromotionRecord>(
    `/promotions/${promotionId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function togglePromotionActive(
  auth: TenantAuthOptions,
  promotionId: string,
  isActive: boolean,
) {
  return updatePromotion(auth, promotionId, { is_active: isActive });
}

export function deletePromotion(auth: TenantAuthOptions, promotionId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/promotions/${promotionId}`,
    { method: "DELETE" },
    auth,
  );
}

export function computeOrderPreview(input: {
  subtotal: number;
  discountValue: number;
  promoType: PromoType | null;
  minOrderAmount: number;
  totalQty: number;
  taxEnabled: boolean;
  taxRatePct: number;
  serviceChargePct: number;
}) {
  const sub = Math.max(0, input.subtotal);
  let discount = 0;
  if (input.promoType && sub >= Math.max(0, input.minOrderAmount)) {
    if (input.promoType === "PERCENT") {
      discount = (sub * Math.min(100, Math.max(0, input.discountValue))) / 100;
    } else if (input.promoType === "FIXED_AMOUNT") {
      discount = Math.min(sub, Math.max(0, input.discountValue));
    } else if (input.promoType === "BUNDLE" && input.totalQty >= 2) {
      discount = Math.min(sub, Math.max(0, input.discountValue));
    }
  }
  const netSubtotal = Math.max(0, sub - discount);
  const serviceCharge = (netSubtotal * Math.max(0, input.serviceChargePct)) / 100;
  const tax = input.taxEnabled
    ? ((netSubtotal + serviceCharge) * Math.max(0, input.taxRatePct)) / 100
    : 0;
  const total = netSubtotal + serviceCharge + tax;
  return { subtotal: sub, discount, serviceCharge, tax, total };
}
