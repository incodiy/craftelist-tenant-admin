import { tenantRequest, type TenantAuthOptions } from "./api-client";
import { readApiBaseUrl } from "./env";

export interface LeaveTypeDto {
  id: string;
  code: string;
  name: string;
  is_paid: boolean;
  annual_quota_days: number;
  is_active: boolean;
}

export interface LeaveRequestDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  leave_type_id: string;
  leave_type_name: string;
  start_date: string;
  end_date: string;
  total_days: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  reason: string | null;
  attachment_asset_id: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface OvertimeRequestDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  work_date: string;
  hours: string;
  multiplier: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  notes: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface CashAdvanceDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  outlet_id: string | null;
  amount: string;
  remaining_balance: string;
  installment_amount: string;
  disbursed_at: string | null;
  status: "PENDING" | "DISBURSED" | "REPAID" | "CANCELLED";
  notes: string | null;
  created_at: string;
}

export interface PayrollComponentDto {
  id: string;
  code: string;
  name: string;
  component_type: "EARNING" | "DEDUCTION" | "COMPANY_CONTRIBUTION";
  is_taxable: boolean;
  is_jht_or_jp_deduction: boolean;
  rate_percent: string | null;
  fixed_amount: string | null;
  wage_cap_amount: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}

export interface TaxTerBracketDto {
  id: string;
  tenant_id: string | null;
  ter_category: "A" | "B" | "C";
  gross_min: string;
  gross_max: string | null;
  rate_percent: string;
  effective_from: string;
  effective_to: string | null;
}

export interface PayrollRunDto {
  id: string;
  period_year: number;
  period_month: number;
  run_kind: "REGULAR" | "ADJUSTMENT";
  adjustment_of_run_id: string | null;
  status: "DRAFT" | "APPROVED" | "PAID";
  posting_mode_snapshot: "NONE" | "CASH_LEDGER" | "DOUBLE_ENTRY_GL";
  total_gross: string;
  total_deductions: string;
  total_company_contributions: string;
  total_net_pay: string;
  notes: string | null;
  approved_at: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface PayrollItemDto {
  id: string;
  payroll_run_id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  cost_center_outlet_id: string | null;
  base_salary_snapshot: string;
  overtime_pay: string;
  other_earnings: string;
  gross_pay: string;
  bpjs_company: string;
  bpjs_employee: string;
  pph21_ter: string;
  cash_advance_deduction: string;
  other_deductions: string;
  net_pay: string;
  is_true_up_period: boolean;
  tax_method: string;
  applied_ter_rate: string;
  breakdown_json: Array<{ code: string; kind: string; amount: string }>;
}

export interface PayrollRunDetailDto {
  run: PayrollRunDto;
  items: PayrollItemDto[];
}

export const listLeaveTypes = (auth: TenantAuthOptions) =>
  tenantRequest<LeaveTypeDto[]>("/hr/leave-types", { method: "GET" }, auth);

export const createLeaveType = (
  auth: TenantAuthOptions,
  body: { code: string; name: string; is_paid: boolean; annual_quota_days: number },
) => tenantRequest<LeaveTypeDto>("/hr/leave-types", { method: "POST", body: JSON.stringify(body) }, auth);

export const updateLeaveType = (
  auth: TenantAuthOptions,
  id: string,
  body: { name?: string; is_paid?: boolean; annual_quota_days?: number; is_active?: boolean },
) => tenantRequest<null>(`/hr/leave-types/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const deleteLeaveType = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/leave-types/${id}`, { method: "DELETE" }, auth);

export const updatePayrollComponent = (
  auth: TenantAuthOptions,
  id: string,
  body: Record<string, unknown>,
) => tenantRequest<null>(`/hr/payroll-components/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const updateTerBracket = (
  auth: TenantAuthOptions,
  id: string,
  body: { effective_to?: string | null; clear_effective_to?: boolean },
) => tenantRequest<null>(`/hr/tax-ter-brackets/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const listLeaveRequests = (auth: TenantAuthOptions, status?: string) =>
  tenantRequest<LeaveRequestDto[]>(`/hr/leave-requests${status ? `?status=${status}` : ""}`, { method: "GET" }, auth);

export const createLeaveRequest = (
  auth: TenantAuthOptions,
  body: {
    employee_id: string;
    leave_type_id: string;
    start_date: string;
    end_date: string;
    total_days: string;
    reason?: string;
  },
) => tenantRequest<{ id: string }>("/hr/leave-requests", { method: "POST", body: JSON.stringify(body) }, auth);

export const decideLeaveRequest = (
  auth: TenantAuthOptions,
  id: string,
  status: "APPROVED" | "REJECTED" | "CANCELLED",
  notes?: string,
) =>
  tenantRequest<null>(
    `/hr/leave-requests/${id}/decision`,
    { method: "POST", body: JSON.stringify({ status, notes }) },
    auth,
  );

export const listOvertimeRequests = (auth: TenantAuthOptions, status?: string) =>
  tenantRequest<OvertimeRequestDto[]>(`/hr/overtime-requests${status ? `?status=${status}` : ""}`, { method: "GET" }, auth);

export const createOvertimeRequest = (
  auth: TenantAuthOptions,
  body: { employee_id: string; work_date: string; hours: string; multiplier: string; notes?: string },
) => tenantRequest<{ id: string }>("/hr/overtime-requests", { method: "POST", body: JSON.stringify(body) }, auth);

export const decideOvertimeRequest = (
  auth: TenantAuthOptions,
  id: string,
  status: "APPROVED" | "REJECTED",
  notes?: string,
) =>
  tenantRequest<null>(
    `/hr/overtime-requests/${id}/decision`,
    { method: "POST", body: JSON.stringify({ status, notes }) },
    auth,
  );

export const listCashAdvances = (auth: TenantAuthOptions) =>
  tenantRequest<CashAdvanceDto[]>("/hr/cash-advances", { method: "GET" }, auth);

export const createCashAdvance = (
  auth: TenantAuthOptions,
  body: { employee_id: string; amount: string; installment_amount: string; notes?: string; idempotency_key: string },
) => tenantRequest<{ id: string }>("/hr/cash-advances", { method: "POST", body: JSON.stringify(body) }, auth);

export const disburseCashAdvance = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/cash-advances/${id}/disburse`, { method: "POST" }, auth);

export const listPayrollComponents = (auth: TenantAuthOptions) =>
  tenantRequest<PayrollComponentDto[]>("/hr/payroll-components", { method: "GET" }, auth);

export const createPayrollComponent = (
  auth: TenantAuthOptions,
  body: Record<string, unknown>,
) => tenantRequest<PayrollComponentDto>("/hr/payroll-components", { method: "POST", body: JSON.stringify(body) }, auth);

export const listTerBrackets = (auth: TenantAuthOptions, category?: string) =>
  tenantRequest<TaxTerBracketDto[]>(`/hr/tax-ter-brackets${category ? `?category=${category}` : ""}`, { method: "GET" }, auth);

export const listPayrollRuns = (auth: TenantAuthOptions) =>
  tenantRequest<PayrollRunDto[]>("/hr/payroll-runs", { method: "GET" }, auth);

export const createPayrollRun = (
  auth: TenantAuthOptions,
  body: { period_year: number; period_month: number; notes?: string; idempotency_key: string },
) => tenantRequest<PayrollRunDetailDto>("/hr/payroll-runs", { method: "POST", body: JSON.stringify(body) }, auth);

export const getPayrollRun = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<PayrollRunDetailDto>(`/hr/payroll-runs/${id}`, { method: "GET" }, auth);

export const approvePayrollRun = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<PayrollRunDto>(`/hr/payroll-runs/${id}/approve`, { method: "POST" }, auth);

export const payPayrollRun = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<PayrollRunDto>(`/hr/payroll-runs/${id}/pay`, { method: "POST" }, auth);

export const createAdjustmentRun = (
  auth: TenantAuthOptions,
  id: string,
  body: { notes: string; idempotency_key: string },
) => tenantRequest<PayrollRunDto>(`/hr/payroll-runs/${id}/adjustment`, { method: "POST", body: JSON.stringify(body) }, auth);

export async function downloadPayslipBlob(auth: TenantAuthOptions, itemId: string): Promise<Blob> {
  const base = readApiBaseUrl().replace(/\/$/, "");
  const headers: Record<string, string> = {};
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  if (auth.tenantId) headers["X-Tenant-Id"] = auth.tenantId;
  const res = await fetch(`${base}/api/v1/hr/payroll-items/${itemId}/payslip`, {
    method: "GET",
    headers,
  });
  if (!res.ok) {
    throw new Error(`Gagal mengunduh slip gaji PDF (HTTP ${res.status}).`);
  }
  return res.blob();
}
