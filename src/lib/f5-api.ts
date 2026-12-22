import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface CashierShift {
  id: string;
  outlet_id: string;
  cashier_user_id: string;
  device_id?: string | null;
  opened_at: string;
  opening_cash: string;
  closed_at?: string | null;
  expected_cash?: string | null;
  actual_counted_cash?: string | null;
  cash_variance?: string | null;
  variance_reason?: string | null;
  status: string;
}

export interface PoQuota {
  id: string;
  outlet_id: string;
  target_date: string;
  quota_limit: number;
  quota_reserved: number;
  quota_confirmed: number;
  quota_available: number;
}

export interface OrderItemModifier {
  id: string;
  product_modifier_id: string;
  modifier_name: string;
  price_delta: string;
  stock_deducted_at?: string | null;
}

export interface OrderItem {
  id: string;
  product_variant_id: string;
  sku_snapshot: string;
  name_snapshot: string;
  qty: string;
  po_quota_weight_snapshot: number;
  unit_price_snapshot: string;
  line_total: string;
  notes?: string | null;
  modifiers: OrderItemModifier[];
}

export interface OrderPayment {
  id: string;
  payment_method_id: string;
  payment_kind: string;
  verification_status: string;
  amount: string;
  proof_asset_id?: string | null;
  paid_at: string;
}

export interface OrderRecord {
  id: string;
  order_no: string;
  outlet_id: string;
  cashier_shift_id?: string | null;
  channel: string;
  order_type: string;
  fulfillment_type: string;
  status: string;
  pickup_date?: string | null;
  reservation_expires_at?: string | null;
  subtotal_amount: string;
  tax_amount: string;
  service_charge_amount: string;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
  deposit_liability_amount: string;
  total_direct_cogs_snapshot: string;
  void_reason_kind?: string | null;
  offline_stock_conflict: boolean;
  notes?: string | null;
  completed_at?: string | null;
  created_at: string;
  items?: OrderItem[];
  payments?: OrderPayment[];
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

export function listPoQuotas(
  auth: TenantAuthOptions,
  params?: { outletId?: string; dateFrom?: string; dateTo?: string },
) {
  const qs = new URLSearchParams();
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.dateFrom) qs.set("date_from", params.dateFrom);
  if (params?.dateTo) qs.set("date_to", params.dateTo);
  const q = qs.toString();
  return tenantRequest<PoQuota[]>(`/po-quotas${q ? `?${q}` : ""}`, { method: "GET" }, auth);
}

export function upsertPoQuota(
  auth: TenantAuthOptions,
  payload: { outlet_id: string; target_date: string; quota_limit: number },
) {
  return tenantRequest<PoQuota>(
    "/po-quotas",
    { method: "PUT", body: JSON.stringify(payload) },
    auth,
  );
}

export function listOrders(
  auth: TenantAuthOptions,
  params?: { outletId?: string; status?: string; orderType?: string; pickupDate?: string },
) {
  const qs = new URLSearchParams();
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.status) qs.set("status", params.status);
  if (params?.orderType) qs.set("order_type", params.orderType);
  if (params?.pickupDate) qs.set("pickup_date", params.pickupDate);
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
    channel: string;
    order_type: "WALK_IN" | "PRE_ORDER";
    fulfillment_type: "PICKUP" | "DELIVERY";
    pickup_date?: string;
    notes?: string;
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
) {
  return tenantRequest<OrderRecord>(
    `/orders/${orderId}/status`,
    { method: "PATCH", body: JSON.stringify({ target_status: targetStatus }) },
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
