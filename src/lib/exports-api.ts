import { buildTenantHeaders, tenantRequest, type TenantAuthOptions } from "./api-client";
import { readApiBaseUrl } from "./env";

export type ReportExportType =
  | "SALES_SUMMARY"
  | "BATCH_HPP"
  | "FEFO_MOVEMENTS"
  | "CASHIER_SHIFTS"
  | "PROFIT_AND_LOSS"
  | "HR_ATTENDANCE_PAYROLL"
  | "GL_TRIAL_BALANCE"
  | "GATEWAY_INV_RECON";

export type ReportExportFormat = "CSV" | "XLSX" | "PDF";

export interface ReportExportFilterDto {
  date_from: string;
  date_to: string;
  outlet_id?: string | null;
}

export interface ReportExportJobDto {
  id: string;
  report_type: ReportExportType;
  export_format: ReportExportFormat;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  row_count: number;
  filter_params: ReportExportFilterDto;
  error_summary?: string | null;
  has_output_asset?: boolean;
  completed_at?: string | null;
  created_at: string;
}

export function listReportExports(
  auth: TenantAuthOptions,
  params?: { page?: number; perPage?: number; reportType?: string },
) {
  const qs = new URLSearchParams();
  qs.set("page", String(params?.page ?? 1));
  qs.set("per_page", String(params?.perPage ?? 20));
  if (params?.reportType) qs.set("report_type", params.reportType);
  return tenantRequest<ReportExportJobDto[]>(`/exports?${qs.toString()}`, { method: "GET" }, auth);
}

export function createReportExport(
  payload: {
    report_type: ReportExportType;
    export_format?: ReportExportFormat;
    date_from: string;
    date_to: string;
    outlet_id?: string | null;
  },
  auth: TenantAuthOptions,
) {
  return tenantRequest<ReportExportJobDto>(
    "/exports",
    { method: "POST", body: JSON.stringify({ export_format: "CSV", ...payload }) },
    auth,
  );
}

export function deleteReportExport(id: string, auth: TenantAuthOptions) {
  return tenantRequest<{ id: string; deleted: boolean }>(`/exports/${id}`, { method: "DELETE" }, auth);
}

export async function downloadReportExportCsv(
  id: string,
  auth: TenantAuthOptions,
  ext: string = "csv",
): Promise<{ filename: string; blob: Blob; rowCount: number }> {
  const url = `${readApiBaseUrl()}/exports/${id}/download`;
  const res = await fetch(url, {
    method: "GET",
    headers: buildTenantHeaders(auth.tenantId ?? null, auth.token),
  });
  if (!res.ok) {
    throw new Error(`Gagal mengunduh laporan ekspor (HTTP ${res.status}).`);
  }
  const disp = res.headers.get("Content-Disposition") ?? "";
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? `laporan_export_${id}.${ext.toLowerCase()}`;
  const rowCountHeader = Number(res.headers.get("X-Export-Row-Count") ?? "0");
  const rowCount = Number.isFinite(rowCountHeader) ? rowCountHeader : 0;
  const blob = await res.blob();
  return { filename, blob, rowCount };
}
