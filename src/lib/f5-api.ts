import type { components } from "../types/api";
import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type CashierShift = components["schemas"]["CashierShiftDto"];
export type ShiftSummary = components["schemas"]["ShiftSummaryDto"];
export type PoQuota = components["schemas"]["PoQuotaDto"];
export type BulkPoQuotaResult = components["schemas"]["BulkPoQuotaResultDto"];
export type PoQuotaCalendar = components["schemas"]["PoQuotaCalendarDto"];
export type PoQuotaCalendarDay = components["schemas"]["PoQuotaCalendarDayDto"];
export type PoQuotaOrderRef = components["schemas"]["PoQuotaOrderRefDto"];
export type ReconcilePoQuotaResult = components["schemas"]["ReconcilePoQuotaResultDto"];
export type HolidayYearStatus = components["schemas"]["HolidayYearStatusDto"];
export type HolidayEntryInput = components["schemas"]["HolidayEntryInput"];
export type HolidaySyncResult = components["schemas"]["HolidaySyncResultDto"];
export type OrderItemModifier = components["schemas"]["OrderItemModifierDto"];
export type OrderItem = components["schemas"]["OrderItemDto"];
export type OrderPayment = components["schemas"]["OrderPaymentDto"];
export type OrderProductionBatch = components["schemas"]["OrderProductionBatchDto"];
export type OrderSummary = components["schemas"]["OrderSummaryDto"];
export type OrderRecord = components["schemas"]["OrderDto"];

export interface SignedAssetUrl {
  asset_id: string;
  signed_url: string;
  expires_in_seconds: number;
}

export function makeIdemKey(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function listShifts(auth: TenantAuthOptions, params?: { outletId?: string; status?: string }) {
  const qs = new URLSearchParams();
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.status) qs.set("status", params.status);
  const q = qs.toString();
  return tenantRequest<CashierShift[]>(`/shifts${q ? `?${q}` : ""}`, { method: "GET" }, auth);
}

export function openShift(
  auth: TenantAuthOptions,
  payload: { outlet_id: string; opening_cash: string; device_id?: string },
  idemKey: string,
) {
  return tenantRequest<CashierShift>(
    "/shifts/open",
    {
      method: "POST",
      headers: { "Idempotency-Key": idemKey },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function closeShift(
  auth: TenantAuthOptions,
  shiftId: string,
  payload: { actual_counted_cash: string; variance_reason?: string },
) {
  return tenantRequest<CashierShift>(
    `/shifts/${shiftId}/close`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function getShiftSummary(auth: TenantAuthOptions, shiftId: string) {
  return tenantRequest<ShiftSummary>(`/shifts/${shiftId}/summary`, { method: "GET" }, auth);
}

export interface OrderNotificationResult {
  log_id: string;
  channel: string;
  event_type: string;
  status: string;
  recipient_masked: string;
  message_preview: string;
  whatsapp_share_url?: string | null;
}

export function sendOrderNotification(
  auth: TenantAuthOptions,
  orderId: string,
  payload: { channel: "EMAIL" | "WHATSAPP"; event_type: "DIGITAL_RECEIPT" | "PO_CONFIRMED" | "PO_READY" | "PO_BALANCE_REMINDER"; recipient?: string },
) {
  return tenantRequest<OrderNotificationResult>(
    `/orders/${orderId}/notifications/send`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function listPoQuotas(
  auth: TenantAuthOptions,
  params?: { outletId?: string; dateFrom?: string; dateTo?: string; page?: number; perPage?: number },
) {
  const qs = new URLSearchParams();
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.dateFrom) qs.set("date_from", params.dateFrom);
  if (params?.dateTo) qs.set("date_to", params.dateTo);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.perPage) qs.set("per_page", String(params.perPage));
  const q = qs.toString();
  return tenantRequest<PoQuota[]>(`/po-quotas${q ? `?${q}` : ""}`, { method: "GET" }, auth);
}

export function upsertPoQuota(
  auth: TenantAuthOptions,
  payload: { outlet_id: string; target_date: string; quota_limit: number; is_closed?: boolean; is_unlimited?: boolean },
) {
  return tenantRequest<PoQuota>(
    "/po-quotas",
    { method: "PUT", body: JSON.stringify(payload) },
    auth,
  );
}

export function updatePoQuota(
  auth: TenantAuthOptions,
  quotaId: string,
  payload: { quota_limit?: number; is_closed?: boolean; is_unlimited?: boolean },
) {
  return tenantRequest<PoQuota>(
    `/po-quotas/${quotaId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deletePoQuota(auth: TenantAuthOptions, quotaId: string) {
  return tenantRequest<{ deleted: boolean; id: string }>(
    `/po-quotas/${quotaId}`,
    { method: "DELETE" },
    auth,
  );
}

export function bulkUpsertPoQuotas(
  auth: TenantAuthOptions,
  payload: {
    outlet_id: string;
    date_from: string;
    date_to: string;
    quota_limit: number;
    is_unlimited?: boolean;
    skip_weekdays: number[];
    skip_mode?: "CLOSE_AS_HOLIDAY" | "SKIP_WITHOUT_ROW";
    overwrite_existing?: boolean;
  },
) {
  return tenantRequest<BulkPoQuotaResult>(
    "/po-quotas/bulk",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function getPoQuotaCalendar(
  auth: TenantAuthOptions,
  params: { outletId: string; dateFrom?: string; days?: number },
) {
  const qs = new URLSearchParams({ outlet_id: params.outletId });
  if (params.dateFrom) qs.set("date_from", params.dateFrom);
  if (params.days) qs.set("days", String(params.days));
  return tenantRequest<PoQuotaCalendar>(`/po-quotas/calendar?${qs.toString()}`, { method: "GET" }, auth);
}

export function listPoQuotaOrders(
  auth: TenantAuthOptions,
  params: { outletId: string; targetDate: string },
) {
  const qs = new URLSearchParams({ outlet_id: params.outletId, target_date: params.targetDate });
  return tenantRequest<PoQuotaOrderRef[]>(`/po-quotas/orders?${qs.toString()}`, { method: "GET" }, auth);
}

export function reconcilePoQuotas(auth: TenantAuthOptions, outletId?: string | null) {
  return tenantRequest<ReconcilePoQuotaResult>(
    "/po-quotas/reconcile",
    { method: "POST", body: JSON.stringify({ outlet_id: outletId || null }) },
    auth,
  );
}

export function getHolidaysYearStatus(auth: TenantAuthOptions, year?: number) {
  const qs = year ? `?year=${year}` : "";
  return tenantRequest<HolidayYearStatus>(`/po-quotas/holidays/status${qs}`, { method: "GET" }, auth);
}

export function syncHolidaysFromEnvFeed(auth: TenantAuthOptions, year?: number) {
  const qs = year ? `?year=${year}` : "";
  return tenantRequest<HolidaySyncResult>(`/po-quotas/holidays/sync${qs}`, { method: "POST" }, auth);
}

export function importTenantHolidays(auth: TenantAuthOptions, entries: HolidayEntryInput[]) {
  return tenantRequest<HolidaySyncResult>(
    "/po-quotas/holidays/import",
    { method: "POST", body: JSON.stringify({ entries }) },
    auth,
  );
}

export interface ListOrdersParams {
  q?: string;
  outletId?: string;
  status?: string;
  orderType?: string;
  fulfillmentType?: string;
  pickupDate?: string;
  dateFrom?: string;
  dateTo?: string;
  hasBalanceDue?: boolean;
  page?: number;
  perPage?: number;
}

export function getOrdersSummary(
  auth: TenantAuthOptions,
  params?: Pick<ListOrdersParams, "q" | "outletId" | "orderType" | "fulfillmentType" | "dateFrom" | "dateTo">,
) {
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.orderType) qs.set("order_type", params.orderType);
  if (params?.fulfillmentType) qs.set("fulfillment_type", params.fulfillmentType);
  if (params?.dateFrom) qs.set("date_from", params.dateFrom);
  if (params?.dateTo) qs.set("date_to", params.dateTo);
  const q = qs.toString();
  return tenantRequest<OrderSummary>(`/orders/summary${q ? `?${q}` : ""}`, { method: "GET" }, auth);
}

export function listOrders(auth: TenantAuthOptions, params?: ListOrdersParams) {
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.status) qs.set("status", params.status);
  if (params?.orderType) qs.set("order_type", params.orderType);
  if (params?.fulfillmentType) qs.set("fulfillment_type", params.fulfillmentType);
  if (params?.pickupDate) qs.set("pickup_date", params.pickupDate);
  if (params?.dateFrom) qs.set("date_from", params.dateFrom);
  if (params?.dateTo) qs.set("date_to", params.dateTo);
  if (params?.hasBalanceDue) qs.set("has_balance_due", "true");
  if (params?.page) qs.set("page", String(params.page));
  if (params?.perPage) qs.set("per_page", String(params.perPage));
  const q = qs.toString();
  return tenantRequest<OrderRecord[]>(`/orders${q ? `?${q}` : ""}`, { method: "GET" }, auth);
}

export function getOrderDetail(auth: TenantAuthOptions, orderId: string) {
  return tenantRequest<OrderRecord>(`/orders/${orderId}`, { method: "GET" }, auth);
}

export function createOrder(
  auth: TenantAuthOptions,
  payload: {
    outlet_id: string;
    cashier_shift_id?: string;
    customer_id?: string;
    delivery_zone_id?: string;
    courier_id?: string;
    delivery_driver_name?: string;
    delivery_driver_phone?: string;
    delivery_tracking_ref?: string;
    channel: string;
    order_type: "WALK_IN" | "PRE_ORDER";
    fulfillment_type: "PICKUP" | "DELIVERY";
    pickup_date?: string;
    production_start_date?: string;
    serving_at?: string;
    delivery_address?: string;
    notes?: string;
    promo_code?: string;
    items: Array<{
      product_variant_id: string;
      qty: string;
      modifier_ids?: string[];
      notes?: string;
    }>;
  },
  idemKey: string,
) {
  return tenantRequest<OrderRecord>(
    "/orders",
    {
      method: "POST",
      headers: { "Idempotency-Key": idemKey },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function addOrderPayment(
  auth: TenantAuthOptions,
  orderId: string,
  payload: {
    payment_method_id: string;
    payment_kind: "FULL" | "DEPOSIT_DP" | "BALANCE_SETTLEMENT";
    amount: string;
    cashier_shift_id?: string;
    counter_confirmed?: boolean;
    complete_if_paid?: boolean;
  },
  idemKey: string,
) {
  return tenantRequest<OrderPayment>(
    `/orders/${orderId}/payments`,
    {
      method: "POST",
      headers: { "Idempotency-Key": idemKey },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function verifyOrderPayment(
  auth: TenantAuthOptions,
  orderId: string,
  paymentId: string,
  decision: "APPROVE" | "REJECT",
  notes?: string,
) {
  return tenantRequest<OrderRecord>(
    `/orders/${orderId}/payments/${paymentId}/verify`,
    { method: "POST", body: JSON.stringify({ decision, notes }) },
    auth,
  );
}

export function transitionOrderStatus(
  auth: TenantAuthOptions,
  orderId: string,
  targetStatus: "CONFIRMED" | "IN_PRODUCTION" | "READY" | "COMPLETED",
  markDelivered?: boolean,
) {
  return tenantRequest<OrderRecord>(
    `/orders/${orderId}/status`,
    { method: "PATCH", body: JSON.stringify({ target_status: targetStatus, mark_delivered: markDelivered }) },
    auth,
  );
}

export function updateOrderDelivery(
  auth: TenantAuthOptions,
  orderId: string,
  payload: {
    courier_id?: string;
    clear_courier?: boolean;
    delivery_driver_name?: string;
    delivery_driver_phone?: string;
    delivery_tracking_ref?: string;
    delivery_status?: "NOT_REQUIRED" | "PENDING_DISPATCH" | "OUT_FOR_DELIVERY" | "DELIVERED";
    production_start_date?: string;
    clear_production_start_date?: boolean;
    serving_at?: string;
  },
) {
  return tenantRequest<OrderRecord>(
    `/orders/${orderId}/delivery`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function voidOrRefundOrder(
  auth: TenantAuthOptions,
  orderId: string,
  payload: {
    action: "VOID" | "REFUND" | "DP_FORFEIT";
    void_reason_kind: "INPUT_ERROR_UNHANDLED" | "DAMAGED_FOOD_RETURN" | "CUSTOMER_CANCEL_PO";
    refund_amount?: string;
    refund_payment_method_id?: string;
    reason: string;
  },
  idemKey: string,
) {
  return tenantRequest<OrderRecord>(
    `/orders/${orderId}/void-or-refund`,
    {
      method: "POST",
      headers: { "Idempotency-Key": idemKey },
      body: JSON.stringify(payload),
    },
    auth,
  );
}

export function getPrivateAssetSignedUrl(auth: TenantAuthOptions, assetId: string) {
  return tenantRequest<SignedAssetUrl>(
    `/assets/${assetId}/signed-url`,
    { method: "GET" },
    auth,
  );
}
