import { buildTenantHeaders, tenantRequest, type TenantAuthOptions } from "./api-client";
import { readApiBaseUrl } from "./env";

export type ImportTypeSlug =
  | "inventory-items"
  | "products"
  | "recipes"
  | "opening-lots";

export type ImportTypeEnum =
  | "INVENTORY_ITEMS"
  | "PRODUCTS"
  | "RECIPES"
  | "OPENING_LOTS";

export interface ImportRowError {
  row_number: number;
  message: string;
}

export interface ImportCommitSummary {
  created_count: number;
  updated_count: number;
  skipped_count: number;
}

export interface ImportPreviewReport {
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  delimiter?: string | null;
  headers: string[];
  preview_rows: Record<string, string>[];
  errors: ImportRowError[];
  summary?: ImportCommitSummary | null;
}

export interface ImportJobDto {
  id: string;
  import_type: ImportTypeEnum;
  status: string;
  source_asset_id: string;
  created_at: string;
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  report: ImportPreviewReport;
}

export interface ImportJobListItemDto {
  id: string;
  import_type: ImportTypeEnum;
  status: string;
  source_asset_id: string;
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  created_at: string;
  updated_at: string;
  summary?: ImportCommitSummary | null;
}

export function listImportJobs(
  auth: TenantAuthOptions,
  params?: { page?: number; perPage?: number; importType?: string; status?: string },
) {
  const qs = new URLSearchParams();
  qs.set("page", String(params?.page ?? 1));
  qs.set("per_page", String(params?.perPage ?? 20));
  if (params?.importType) qs.set("import_type", params.importType);
  if (params?.status) qs.set("status", params.status);
  return tenantRequest<ImportJobListItemDto[]>(`/imports?${qs.toString()}`, { method: "GET" }, auth);
}

export function getImportJob(id: string, auth: TenantAuthOptions) {
  return tenantRequest<ImportJobDto>(`/imports/${id}`, { method: "GET" }, auth);
}

export function createImportPreview(
  importType: ImportTypeSlug,
  payload: { csv_content: string; source_asset_id?: string | null },
  auth: TenantAuthOptions,
) {
  return tenantRequest<ImportJobDto>(
    `/imports/${importType}`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function commitImportJob(id: string, auth: TenantAuthOptions) {
  return tenantRequest<ImportJobDto>(`/imports/${id}/commit`, { method: "POST" }, auth);
}

export function deleteImportJob(id: string, auth: TenantAuthOptions) {
  return tenantRequest<{ id: string; deleted: boolean }>(`/imports/${id}`, { method: "DELETE" }, auth);
}

export async function downloadImportTemplateCsv(
  importType: ImportTypeSlug,
  auth: TenantAuthOptions,
): Promise<{ filename: string; blob: Blob }> {
  const url = `${readApiBaseUrl()}/imports/templates/${importType}`;
  const res = await fetch(url, {
    method: "GET",
    headers: buildTenantHeaders(auth.tenantId ?? null, auth.token),
  });
  if (!res.ok) {
    throw new Error(`Gagal mengunduh templat CSV (HTTP ${res.status}).`);
  }
  const disp = res.headers.get("Content-Disposition") ?? "";
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? `template_${importType}.csv`;
  const blob = await res.blob();
  return { filename, blob };
}

export async function uploadPrivateCsvToStorage(
  file: File,
  auth: TenantAuthOptions,
): Promise<{ assetId: string; csvContent: string }> {
  const csvContent = await file.text();
  const presign = await tenantRequest<{
    asset_id: string;
    upload_url: string;
  }>(
    "/assets/upload-url",
    {
      method: "POST",
      body: JSON.stringify({
        asset_kind: "IMPORT_FILE",
        ext: "csv",
        mime_type: "text/csv",
        size_bytes: file.size,
      }),
    },
    auth,
  );
  const putRes = await fetch(presign.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": "text/csv" },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(`Gagal mengunggah file ke penyimpanan privat (HTTP ${putRes.status}).`);
  }
  return { assetId: presign.data.asset_id, csvContent };
}

export function getPrivateAssetSignedUrl(assetId: string, auth: TenantAuthOptions) {
  return tenantRequest<{ asset_id: string; signed_url: string; expires_in_seconds: number }>(
    `/assets/${assetId}/signed-url`,
    { method: "GET" },
    auth,
  );
}

export async function exportCsvRoundTrip(
  importType: ImportTypeSlug,
  auth: TenantAuthOptions,
  params?: { outletId?: string; includeZeroStock?: boolean },
): Promise<{ filename: string; blob: Blob; rowCount: number }> {
  const qs = new URLSearchParams();
  if (params?.outletId) qs.set("outlet_id", params.outletId);
  if (params?.includeZeroStock) qs.set("include_zero_stock", "true");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const url = `${readApiBaseUrl()}/imports/exports/${importType}${suffix}`;
  const res = await fetch(url, {
    method: "GET",
    headers: buildTenantHeaders(auth.tenantId ?? null, auth.token),
  });
  if (!res.ok) {
    throw new Error(`Gagal mengekspor data CSV (HTTP ${res.status}).`);
  }
  const disp = res.headers.get("Content-Disposition") ?? "";
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? `export_${importType}.csv`;
  const rowCountHeader = Number(res.headers.get("X-Export-Row-Count") ?? "0");
  const rowCount = Number.isFinite(rowCountHeader) ? rowCountHeader : 0;
  const blob = await res.blob();
  return { filename, blob, rowCount };
}
