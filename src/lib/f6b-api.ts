import { tenantRequest, type TenantAuthOptions } from "./api-client";
import { computePromoDiscountAmount } from "../features/promotions/promotions-utils";
export {
  createPromotion,
  deletePromotion,
  listPromotions,
  togglePromotionActive,
  updatePromotion,
  type CreatePromotionPayload,
  type PromoType,
  type PromotionRecord,
  type UpdatePromotionPayload,
} from "./promotions-api";
import type { PromoType } from "./promotions-api";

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

export function computeOrderPreview(input: {
  subtotal: number;
  discountValue: number;
  promoType: PromoType | null;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  bundleMinQty?: number | null;
  totalQty: number;
  taxEnabled: boolean;
  taxRatePct: number;
  serviceChargePct: number;
}) {
  const sub = Math.max(0, input.subtotal);
  const discount = input.promoType
    ? computePromoDiscountAmount({
        subtotal: sub,
        promoType: input.promoType,
        discountValue: input.discountValue,
        minOrderAmount: input.minOrderAmount,
        maxDiscountAmount: input.maxDiscountAmount,
        bundleMinQty: input.bundleMinQty,
        totalQty: input.totalQty,
      })
    : 0;
  const netSubtotal = Math.max(0, sub - discount);
  const serviceCharge = (netSubtotal * Math.max(0, input.serviceChargePct)) / 100;
  const tax = input.taxEnabled
    ? ((netSubtotal + serviceCharge) * Math.max(0, input.taxRatePct)) / 100
    : 0;
  const total = netSubtotal + serviceCharge + tax;
  return { subtotal: sub, discount, serviceCharge, tax, total };
}
