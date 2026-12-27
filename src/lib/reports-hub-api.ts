import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface SalesReportPointDto {
  metric_date: string;
  orders_count: number;
  gross_revenue: string;
  net_revenue: string;
  direct_cogs: string;
  waste_expense: string;
  gateway_fee: string;
}

export interface SalesChannelBreakdownDto {
  channel: string;
  orders_count: number;
  revenue: string;
}

export interface SalesTopSkuDto {
  sku_name: string;
  qty_sold: string;
  revenue: string;
}

export interface SalesReportDto {
  date_from: string;
  date_to: string;
  total_orders: number;
  gross_revenue: string;
  net_revenue: string;
  direct_cogs: string;
  total_gateway_fee: string;
  channels: SalesChannelBreakdownDto[];
  top_skus: SalesTopSkuDto[];
  daily_rollups: SalesReportPointDto[];
}

export interface InventoryExpiringLotDto {
  lot_id: string;
  lot_code: string;
  item_name: string;
  outlet_code: string;
  expiry_date?: string | null;
  qty_remaining: string;
  remaining_value: string;
  status_tag: string;
}

export interface InventoryReportDto {
  active_lots_count: number;
  total_stock_value: string;
  expiring_soon_count: number;
  expired_pending_count: number;
  waste_writeoff_total: string;
  lots_attention: InventoryExpiringLotDto[];
}

export interface HrReportRowDto {
  employee_id: string;
  employee_code: string;
  full_name: string;
  outlet_label: string;
  present_days: number;
  late_days: number;
  overtime_minutes: number;
  missing_clockouts: number;
}

export interface HrReportDto {
  date_from: string;
  date_to: string;
  active_employees: number;
  total_attendance_logs: number;
  total_overtime_minutes: number;
  active_cash_advances: string;
  latest_payroll_net?: string | null;
  payroll_included: boolean;
  rows: HrReportRowDto[];
}

export interface ReportScheduleDto {
  id: string;
  report_type: string;
  export_format: string;
  cadence: string;
  channel: string;
  recipient_target: string;
  filter_params: Record<string, unknown>;
  last_run_at?: string | null;
  next_run_at?: string | null;
  is_active: boolean;
  created_at: string;
}

function buildRangeQs(params: { dateFrom?: string; dateTo?: string; outletId?: string | null }) {
  const qs = new URLSearchParams();
  if (params.dateFrom) qs.set("date_from", params.dateFrom);
  if (params.dateTo) qs.set("date_to", params.dateTo);
  if (params.outletId) qs.set("outlet_id", params.outletId);
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export function fetchSalesReport(
  auth: TenantAuthOptions,
  params: { dateFrom?: string; dateTo?: string; outletId?: string | null },
) {
  return tenantRequest<SalesReportDto>(`/reports/sales${buildRangeQs(params)}`, { method: "GET" }, auth);
}

export function fetchInventoryReport(auth: TenantAuthOptions, outletId?: string | null) {
  return tenantRequest<InventoryReportDto>(
    `/reports/inventory${buildRangeQs({ outletId })}`,
    { method: "GET" },
    auth,
  );
}

export function fetchHrReport(
  auth: TenantAuthOptions,
  params: { dateFrom?: string; dateTo?: string; outletId?: string | null },
) {
  return tenantRequest<HrReportDto>(`/reports/hr${buildRangeQs(params)}`, { method: "GET" }, auth);
}

export function refreshDailyRollups(
  auth: TenantAuthOptions,
  params: { dateFrom?: string; dateTo?: string },
) {
  return tenantRequest<{ refreshed_days: number }>(
    `/reports/rollups/refresh${buildRangeQs(params)}`,
    { method: "POST" },
    auth,
  );
}

export function listReportSchedules(auth: TenantAuthOptions) {
  return tenantRequest<ReportScheduleDto[]>("/reports/schedules", { method: "GET" }, auth);
}

export function createReportSchedule(
  payload: {
    report_type: string;
    export_format: string;
    cadence: string;
    channel: string;
    recipient_target: string;
    filter_params?: Record<string, unknown>;
  },
  auth: TenantAuthOptions,
) {
  return tenantRequest<{ id: string }>(
    "/reports/schedules",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateReportSchedule(
  id: string,
  payload: {
    report_type?: string;
    export_format?: string;
    cadence?: string;
    channel?: string;
    recipient_target?: string;
    is_active?: boolean;
  },
  auth: TenantAuthOptions,
) {
  return tenantRequest<null>(
    `/reports/schedules/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteReportSchedule(id: string, auth: TenantAuthOptions) {
  return tenantRequest<{ id: string; deleted: boolean }>(
    `/reports/schedules/${id}`,
    { method: "DELETE" },
    auth,
  );
}

export function fetchExportSignedUrl(jobId: string, auth: TenantAuthOptions) {
  return tenantRequest<{ signed_url: string; expires_in_seconds: number }>(
    `/exports/${jobId}/signed-url`,
    { method: "GET" },
    auth,
  );
}
