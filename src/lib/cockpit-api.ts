import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface CockpitPeriod {
  preset: string;
  date_from: string;
  date_to: string;
  prev_date_from: string;
  prev_date_to: string;
  granularity: "DAILY" | "WEEKLY" | "MONTHLY";
  days_count: number;
}

export interface RevenueSeriesPoint {
  bucket_start: string;
  bucket_end: string;
  label: string;
  net_revenue: string;
  cash_in: string;
  direct_cogs: string;
  gross_profit: string;
  refund_amount?: string;
  orders_count: number;
}

export interface CashOutSegment {
  segment_key: string;
  allocation: string;
  amount: string;
  tx_count: number;
}

export interface ChannelMixItem {
  channel: string;
  revenue: string;
  orders_count: number;
}

export interface PaymentMethodMixItem {
  payment_method_id: string;
  code: string;
  name: string;
  amount: string;
  tx_count: number;
}

export interface PoPipelineStage {
  status: string;
  orders_count: number;
  total_amount: string;
  paid_amount: string;
  receivable_amount: string;
  overdue_pickup_count: number;
}

export interface LotHealthSegment {
  status: string;
  lots_count: number;
  stock_value: string;
}

export interface NextPayableDue {
  purchase_order_id: string;
  po_number: string;
  supplier_name: string;
  due_date: string | null;
  amount_due: string;
  is_overdue: boolean;
  unpaid_count: number;
}

export interface ProductionSummary {
  planned_count: number;
  in_progress_count: number;
  completed_period_count: number;
  batch_waste_period?: string;
  lot_write_off_waste_period?: string;
  waste_spoilage_period: string;
}

export interface ProductStudioPulse {
  draft_plans_count: number;
  ready_for_launch_count: number;
  launched_plans_count: number;
  margin_eroded_count: number;
}

export interface FixedCostBepPulse {
  recurring_available: boolean;
  recurring_unavailable_reason: string | null;
  monthly_fixed_burn: string;
  total_capex_active: string;
  mtd_gross_profit: string;
  bep_coverage_pct: string;
  capex_count: number;
}

export interface HrPulse {
  available: boolean;
  unavailable_reason: string | null;
  active_employees_count: number;
  pending_leaves_count: number;
  open_cash_advances_count: number;
  open_cash_advances_balance: string;
  latest_payroll_status: string | null;
  latest_payroll_period: string | null;
}

export interface FinanceGlPulse {
  available: boolean;
  unavailable_reason: string | null;
  gl_cutover_status: string;
  draft_journals_count: number;
  unbalanced_draft_journals_count: number;
  pending_manual_payments_count: number;
}

export interface EnterprisePulse {
  product_studio: ProductStudioPulse;
  fixed_cost_bep: FixedCostBepPulse;
  hr_summary: HrPulse;
  finance_gl_summary: FinanceGlPulse;
}

export interface CashflowForecast30d {
  po_expected_in_30d: string;
  ap_due_30d: string;
  recurring_due_30d: string;
  recurring_included: boolean;
  projected_net_30d: string;
}

export interface LastCompletedOrderHint {
  order_no: string;
  completed_date: string;
  total_amount: string;
}

export interface CockpitAlertsSummary {
  total: number;
  critical: number;
  warn: number;
}

export interface CockpitPnlSummary {
  date_from: string;
  date_to: string;
  outlet_id: string | null;
  gross_revenue_completed: string;
  refund_contra_revenue: string;
  net_revenue: string;
  direct_cogs_actual: string;
  gross_profit: string;
  business_operational_expense: string;
  payroll_expense?: string;
  waste_spoilage_expense: string;
  dp_forfeit_other_income: string;
  net_business_profit: string;
  personal_cash_out: string;
  po_deposit_liability_balance: string;
}

export interface OutletCockpitSummary {
  outlet_id: string;
  outlet_code: string;
  outlet_name: string;
  is_open: boolean;
  today_revenue: string;
  today_orders_count: number;
  period_revenue: string;
  period_orders_count: number;
  po_receivables: string;
  active_shifts_count: number;
}

export interface TopSkuProfit {
  product_variant_id: string;
  sku_code: string;
  product_name: string;
  variant_name: string;
  image_url: string | null;
  qty_sold: string;
  gross_revenue: string;
  allocated_discount: string;
  net_revenue: string;
  direct_cogs: string;
  gross_profit: string;
  margin_pct: string;
}

export interface CockpitAlertItem {
  category: string;
  severity: string;
  title: string;
  message: string;
  entity_id: string;
  sku_code?: string | null;
  item_name?: string | null;
  lot_code?: string | null;
  outlet_name?: string | null;
  image_url?: string | null;
  recommended_action?: string | null;
}

export interface OwnerCockpitData {
  as_of_date: string;
  timezone?: string;
  period: CockpitPeriod;
  active_channel: string | null;
  today_revenue: string;
  today_cash_in: string;
  po_receivables: string;
  po_deposit_liability: string;
  business_cash_out_month: string;
  personal_cash_out: string;
  period_personal_cash_out?: string;
  supplier_payables_due: string;
  active_alerts_count: number;
  alerts_summary: CockpitAlertsSummary;
  period_pnl: CockpitPnlSummary;
  previous_pnl: CockpitPnlSummary;
  period_cash_in: string;
  previous_cash_in: string;
  period_business_cash_out: string;
  previous_business_cash_out: string;
  daily_series: RevenueSeriesPoint[];
  previous_series?: RevenueSeriesPoint[];
  cash_out_breakdown: CashOutSegment[];
  channel_mix: ChannelMixItem[];
  payment_method_mix: PaymentMethodMixItem[];
  po_pipeline: PoPipelineStage[];
  lot_health: LotHealthSegment[];
  next_payable_due: NextPayableDue | null;
  production_summary: ProductionSummary;
  cashflow_forecast_30d?: CashflowForecast30d;
  enterprise_pulse?: EnterprisePulse;
  last_completed_order_hint: LastCompletedOrderHint | null;
  outlets: OutletCockpitSummary[];
  top_skus: TopSkuProfit[];
  urgent_alerts: CockpitAlertItem[];
}

export interface DrilldownOrderRow {
  order_id: string;
  order_no: string;
  outlet_name: string;
  channel: string;
  order_type: string;
  status: string;
  pickup_date: string | null;
  is_overdue: boolean;
  occurred_at: string;
  discount_amount: string;
  total_amount: string;
  paid_amount: string;
  items_count: number;
}

export interface DrilldownCashRow {
  id: string;
  outlet_name: string | null;
  allocation: string;
  direction: string;
  entry_kind: string;
  amount: string;
  occurred_at: string;
  notes: string | null;
}

export interface DrilldownPaymentRow {
  id: string;
  order_id: string;
  order_no: string;
  outlet_name: string;
  payment_method_name: string;
  payment_kind: string;
  verification_status: string;
  amount: string;
  paid_at: string;
}

export interface CockpitDrilldownData {
  mode: "orders" | "cash_ledger" | "payments";
  orders: DrilldownOrderRow[];
  cash_entries: DrilldownCashRow[];
  payments: DrilldownPaymentRow[];
}

export interface PulseHrSummary {
  active_employees_count: number;
  pending_leaves_count: number;
  open_cash_advances_count: number;
  latest_payroll_status: string | null;
  latest_payroll_period: string | null;
}

export interface PulseFinanceSummary {
  pending_manual_payments_count: number;
  unpaid_supplier_invoices_count: number;
  gl_cutover_status: string | null;
  draft_journals_count: number;
  unbalanced_draft_journals_count: number;
}

export interface OperationalPulseData {
  as_of_date: string;
  timezone?: string;
  active_shifts: Array<{
    shift_id: string;
    outlet_id: string;
    outlet_name: string;
    cashier_name: string;
    opened_at: string;
  }>;
  today_orders_by_status: Array<{ status: string; count: number }>;
  po_pickups_upcoming: Array<{
    order_id: string;
    order_no: string;
    outlet_name: string;
    status: string;
    pickup_date: string;
    is_overdue: boolean;
  }>;
  overdue_pickups_count: number;
  production_queue: Array<{
    batch_id: string;
    batch_code: string;
    recipe_name: string;
    outlet_name: string;
    status: string;
    expected_yield_qty: string;
  }>;
  operational_alerts: Array<{
    category: string;
    severity: string;
    title: string;
    message: string;
    entity_id: string;
    outlet_name?: string | null;
    recommended_action?: string | null;
  }>;
  hr_summary?: PulseHrSummary | null;
  finance_summary?: PulseFinanceSummary | null;
}

export interface CockpitQueryParams {
  outletId?: string;
  preset?: string;
  dateFrom?: string;
  dateTo?: string;
  channel?: string;
  refresh?: boolean;
}

export function fetchOwnerCockpit(auth: TenantAuthOptions, params: CockpitQueryParams = {}) {
  const qs = new URLSearchParams();
  if (params.outletId) qs.set("outlet_id", params.outletId);
  if (params.preset) qs.set("preset", params.preset);
  if (params.preset === "custom" && params.dateFrom && params.dateTo) {
    qs.set("date_from", params.dateFrom);
    qs.set("date_to", params.dateTo);
  }
  if (params.channel) qs.set("channel", params.channel);
  if (params.refresh) qs.set("refresh", "true");
  const query = qs.toString();
  return tenantRequest<OwnerCockpitData>(
    `/finance/owner-cockpit${query ? `?${query}` : ""}`,
    { method: "GET" },
    auth,
  );
}

export interface DrilldownQueryParams extends CockpitQueryParams {
  mode: "orders" | "cash_ledger" | "payments";
  orderType?: "PRE_ORDER" | "WALK_IN";
  paymentMethodId?: string;
  orderStatus?: string;
  entryKind?: string;
  page?: number;
  perPage?: number;
}

export function fetchCockpitDrilldown(auth: TenantAuthOptions, params: DrilldownQueryParams) {
  const qs = new URLSearchParams({ mode: params.mode });
  if (params.outletId) qs.set("outlet_id", params.outletId);
  if (params.preset) qs.set("preset", params.preset);
  if (params.dateFrom) qs.set("date_from", params.dateFrom);
  if (params.dateTo) qs.set("date_to", params.dateTo);
  if (params.channel) qs.set("channel", params.channel);
  if (params.orderType) qs.set("order_type", params.orderType);
  if (params.paymentMethodId) qs.set("payment_method_id", params.paymentMethodId);
  if (params.orderStatus) qs.set("order_status", params.orderStatus);
  if (params.entryKind) qs.set("entry_kind", params.entryKind);
  qs.set("page", String(params.page ?? 1));
  qs.set("per_page", String(params.perPage ?? 8));
  return tenantRequest<CockpitDrilldownData>(
    `/finance/owner-cockpit/drilldown?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}

export function fetchOperationalPulse(auth: TenantAuthOptions, outletId?: string) {
  const qs = outletId ? `?outlet_id=${encodeURIComponent(outletId)}` : "";
  return tenantRequest<OperationalPulseData>(
    `/workspace/operational-pulse${qs}`,
    { method: "GET" },
    auth,
  );
}
