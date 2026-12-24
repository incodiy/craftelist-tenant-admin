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

export interface OutletCockpitSummary {
  outlet_id: string;
  outlet_code: string;
  outlet_name: string;
  is_open: boolean;
  today_revenue: string;
  today_orders_count: number;
  po_receivables: string;
  active_shifts_count: number;
}

export interface TopSkuProfit {
  product_variant_id: string;
  sku_code: string;
  variant_name: string;
  qty_sold: string;
  gross_revenue: string;
  direct_cogs: string;
  gross_profit: string;
}

export interface CockpitAlertItem {
  category: string;
  severity: string;
  title: string;
  message: string;
  entity_id: string;
}

export interface OwnerCockpitData {
  as_of_date: string;
  today_revenue: string;
  today_cash_in: string;
  po_receivables: string;
  po_deposit_liability: string;
  business_cash_out_month: string;
  personal_cash_out: string;
  supplier_payables_due: string;
  active_alerts_count: number;
  outlets: OutletCockpitSummary[];
  top_skus: TopSkuProfit[];
  urgent_alerts: CockpitAlertItem[];
}

export type PromoType = "PERCENT" | "FIXED_AMOUNT" | "BUNDLE";

export interface PromotionRecord {
  id: string;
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
  code: string;
  promo_type: PromoType;
  discount_value: string;
  min_order_amount?: string;
  quota_total?: number | null;
  valid_from: string;
  valid_until: string;
  is_active?: boolean;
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

export function deleteCapexAsset(auth: TenantAuthOptions, capexId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/finance/capex/${capexId}`,
    { method: "DELETE" },
    auth,
  );
}

export function fetchOwnerCockpit(auth: TenantAuthOptions, outletId?: string) {
  const qs = outletId ? `?outlet_id=${encodeURIComponent(outletId)}` : "";
  return tenantRequest<OwnerCockpitData>(`/finance/owner-cockpit${qs}`, { method: "GET" }, auth);
}

export function listPromotions(auth: TenantAuthOptions, isActive?: boolean) {
  const qs = new URLSearchParams({ per_page: "100" });
  if (typeof isActive === "boolean") qs.set("is_active", String(isActive));
  return tenantRequest<PromotionRecord[]>(`/promotions?${qs.toString()}`, { method: "GET" }, auth);
}

export function createPromotion(auth: TenantAuthOptions, payload: CreatePromotionPayload) {
  return tenantRequest<PromotionRecord>(
    "/promotions",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function togglePromotionActive(
  auth: TenantAuthOptions,
  promotionId: string,
  isActive: boolean,
) {
  return tenantRequest<PromotionRecord>(
    `/promotions/${promotionId}`,
    { method: "PATCH", body: JSON.stringify({ is_active: isActive }) },
    auth,
  );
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
