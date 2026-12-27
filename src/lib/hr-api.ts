import { tenantRequest, type TenantAuthOptions } from "./api-client";
import { readApiBaseUrl } from "./env";

export interface DepartmentDto {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export interface JobPositionDto {
  id: string;
  department_id: string;
  department_name: string | null;
  code: string;
  name: string;
  is_active: boolean;
}

export interface WorkShiftTemplateDto {
  id: string;
  code: string;
  name: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean;
  grace_minutes_late: number;
  break_minutes: number;
  is_active: boolean;
}

export interface PublicHolidayDto {
  id: string;
  tenant_id: string | null;
  holiday_date: string;
  name: string;
  is_national: boolean;
}

export interface EmployeeDto {
  id: string;
  user_id: string | null;
  home_outlet_id: string | null;
  cost_center_outlet_id: string | null;
  department_id: string;
  department_name: string | null;
  job_position_id: string;
  job_position_name: string | null;
  employee_code: string;
  full_name: string;
  employment_status: "ACTIVE" | "RESIGNED" | "INACTIVE";
  joined_date: string;
  resigned_date: string | null;
  ptkp_status: string;
  base_salary: string;
  nik_hint: string | null;
  npwp_hint: string | null;
  bank_account_hint: string | null;
  has_kiosk_pin: boolean;
  has_kiosk_qr: boolean;
  pin_locked_until: string | null;
  created_at: string;
}

export interface KioskDeviceDto {
  id: string;
  outlet_id: string;
  outlet_name: string | null;
  device_name: string;
  last_seen_at: string | null;
  is_active: boolean;
  revoked_at: string | null;
  created_at: string;
}

export interface KioskDeviceCreatedDto {
  device: KioskDeviceDto;
  kiosk_token_once: string;
}

export interface EmployeeScheduleDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  outlet_id: string;
  shift_template_id: string;
  shift_name: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean;
  work_date: string;
  notes: string | null;
}

export interface AttendanceLogDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  scheduled_outlet_id: string | null;
  actual_clock_in_outlet_id: string | null;
  shift_work_date: string;
  clock_in_at: string | null;
  clock_out_at: string | null;
  source: string;
  selfie_asset_id: string | null;
  missing_clockout: boolean;
  late_minutes: number;
  notes: string | null;
}

export interface KioskScheduleEntryDto {
  employee_id: string;
  employee_code: string;
  full_name: string;
  shift_name: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean;
  work_date: string;
  already_clocked_in: boolean;
  already_clocked_out: boolean;
}

export const PTKP_OPTIONS = [
  "TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3",
] as const;

export const listDepartments = (auth: TenantAuthOptions) =>
  tenantRequest<DepartmentDto[]>("/hr/departments", { method: "GET" }, auth);

export const createDepartment = (auth: TenantAuthOptions, body: { code: string; name: string }) =>
  tenantRequest<DepartmentDto>("/hr/departments", { method: "POST", body: JSON.stringify(body) }, auth);

export const deleteDepartment = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/departments/${id}`, { method: "DELETE" }, auth);

export const updateDepartment = (
  auth: TenantAuthOptions,
  id: string,
  body: { name?: string; is_active?: boolean },
) => tenantRequest<null>(`/hr/departments/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const updatePosition = (
  auth: TenantAuthOptions,
  id: string,
  body: { department_id?: string; name?: string; is_active?: boolean },
) => tenantRequest<null>(`/hr/positions/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const deletePosition = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/positions/${id}`, { method: "DELETE" }, auth);

export const updateShiftTemplate = (
  auth: TenantAuthOptions,
  id: string,
  body: {
    name?: string;
    start_time?: string;
    end_time?: string;
    crosses_midnight?: boolean;
    grace_minutes_late?: number;
    break_minutes?: number;
    is_active?: boolean;
  },
) => tenantRequest<null>(`/hr/shifts/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const deleteShiftTemplate = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/shifts/${id}`, { method: "DELETE" }, auth);

export const updateHoliday = (
  auth: TenantAuthOptions,
  id: string,
  body: { holiday_date?: string; name?: string },
) => tenantRequest<null>(`/hr/holidays/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const deleteHoliday = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/holidays/${id}`, { method: "DELETE" }, auth);

export const deleteSchedule = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/schedules/${id}`, { method: "DELETE" }, auth);

export const getAttendanceSelfieUrl = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<{ signed_url: string; expires_in_seconds: number }>(
    `/hr/attendance/${id}/selfie-url`,
    { method: "GET" },
    auth,
  );

export const listPositions = (auth: TenantAuthOptions) =>
  tenantRequest<JobPositionDto[]>("/hr/positions", { method: "GET" }, auth);

export const createPosition = (
  auth: TenantAuthOptions,
  body: { department_id: string; code: string; name: string },
) => tenantRequest<JobPositionDto>("/hr/positions", { method: "POST", body: JSON.stringify(body) }, auth);

export const listShiftTemplates = (auth: TenantAuthOptions) =>
  tenantRequest<WorkShiftTemplateDto[]>("/hr/shifts", { method: "GET" }, auth);

export const createShiftTemplate = (
  auth: TenantAuthOptions,
  body: {
    code: string;
    name: string;
    start_time: string;
    end_time: string;
    crosses_midnight: boolean;
    grace_minutes_late: number;
    break_minutes: number;
  },
) => tenantRequest<WorkShiftTemplateDto>("/hr/shifts", { method: "POST", body: JSON.stringify(body) }, auth);

export const listHolidays = (auth: TenantAuthOptions, year?: number) =>
  tenantRequest<PublicHolidayDto[]>(`/hr/holidays${year ? `?year=${year}` : ""}`, { method: "GET" }, auth);

export const createHoliday = (auth: TenantAuthOptions, body: { holiday_date: string; name: string }) =>
  tenantRequest<PublicHolidayDto>("/hr/holidays", { method: "POST", body: JSON.stringify(body) }, auth);

export const listEmployees = (
  auth: TenantAuthOptions,
  params?: { page?: number; per_page?: number; outlet_id?: string; status?: string },
) => {
  const qs = new URLSearchParams();
  qs.set("page", String(params?.page ?? 1));
  qs.set("per_page", String(params?.per_page ?? 50));
  if (params?.outlet_id) qs.set("outlet_id", params.outlet_id);
  if (params?.status) qs.set("status", params.status);
  return tenantRequest<EmployeeDto[]>(`/hr/employees?${qs.toString()}`, { method: "GET" }, auth);
};

export const getEmployee = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<EmployeeDto>(`/hr/employees/${id}`, { method: "GET" }, auth);

export const createEmployee = (auth: TenantAuthOptions, body: Record<string, unknown>) =>
  tenantRequest<EmployeeDto>("/hr/employees", { method: "POST", body: JSON.stringify(body) }, auth);

export const updateEmployee = (auth: TenantAuthOptions, id: string, body: Record<string, unknown>) =>
  tenantRequest<EmployeeDto>(`/hr/employees/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const rotateEmployeeQr = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<{ employee_id: string; qr_token_once: string }>(
    `/hr/employees/${id}/rotate-qr`,
    { method: "POST" },
    auth,
  );

export const listKioskDevices = (auth: TenantAuthOptions, outletId?: string) =>
  tenantRequest<KioskDeviceDto[]>(
    `/hr/kiosk-devices${outletId ? `?outlet_id=${outletId}` : ""}`,
    { method: "GET" },
    auth,
  );

export const createKioskDevice = (
  auth: TenantAuthOptions,
  body: { outlet_id: string; device_name: string },
) =>
  tenantRequest<KioskDeviceCreatedDto>(
    "/hr/kiosk-devices",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const revokeKioskDevice = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/hr/kiosk-devices/${id}/revoke`, { method: "POST" }, auth);

export const listSchedules = (
  auth: TenantAuthOptions,
  dateFrom: string,
  dateTo: string,
  outletId?: string,
) => {
  const qs = new URLSearchParams({ date_from: dateFrom, date_to: dateTo });
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<EmployeeScheduleDto[]>(`/hr/schedules?${qs.toString()}`, { method: "GET" }, auth);
};

export const upsertSchedule = (
  auth: TenantAuthOptions,
  body: { employee_id: string; outlet_id: string; shift_template_id: string; work_date: string; notes?: string },
) => tenantRequest<{ id: string }>("/hr/schedules", { method: "POST", body: JSON.stringify(body) }, auth);

export const listAttendance = (
  auth: TenantAuthOptions,
  dateFrom: string,
  dateTo: string,
  outletId?: string,
) => {
  const qs = new URLSearchParams({ date_from: dateFrom, date_to: dateTo });
  if (outletId) qs.set("outlet_id", outletId);
  return tenantRequest<AttendanceLogDto[]>(`/hr/attendance?${qs.toString()}`, { method: "GET" }, auth);
};

export async function kioskRequest<T>(
  path: string,
  kioskToken: string,
  init: RequestInit = {},
): Promise<{ success: boolean; data: T; message: string }> {
  const base = readApiBaseUrl().replace(/\/$/, "");
  const res = await fetch(`${base}${path.startsWith("/") ? path : `/${path}`}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Kiosk-Token": kioskToken.trim(),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const body = (await res.json().catch(() => null)) as { success: boolean; data: T; message: string } | null;
  if (!res.ok || !body?.success) {
    throw new Error(body?.message || `Permintaan kiosk gagal (HTTP ${res.status})`);
  }
  return body;
}
