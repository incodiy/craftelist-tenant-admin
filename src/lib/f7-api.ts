import { tenantRequest, type ApiEnvelope, type TenantAuthOptions } from "./api-client";
import { useTenantContextStore } from "../stores/tenant-context";
import type { components } from "../types/api";

export type CashEntryKind = components["schemas"]["CashEntryKindEnum"];
export type CashLedgerEntryDto = components["schemas"]["CashLedgerEntryDto"];
export type CreateCashLedgerRequest = components["schemas"]["CreateCashLedgerRequest"];
export type ReverseCashLedgerRequest = components["schemas"]["ReverseCashLedgerRequest"];
export type CashLedgerSummaryDto = components["schemas"]["CashLedgerSummaryDto"];
export type CashLedgerDailyPointDto = components["schemas"]["CashLedgerDailyPointDto"];
export type CashLedgerKindBreakdownDto = components["schemas"]["CashLedgerKindBreakdownDto"];
export type CashLedgerCategoryBreakdownDto = components["schemas"]["CashLedgerCategoryBreakdownDto"];

export interface ProfitAndLossDto {
  date_from: string;
  date_to: string;
  outlet_id?: string | null;
  gross_revenue_completed: string;
  tax_collected_excluded: string;
  delivery_fee_collected_excluded: string;
  refund_contra_revenue: string;
  net_revenue: string;
  direct_cogs_actual: string;
  gross_profit: string;
  business_operational_expense: string;
  payroll_expense: string;
  waste_spoilage_expense: string;
  waste_excluded_non_pnl: string;
  depreciation_expense: string;
  gateway_fee_expense: string;
  total_operating_expenses: string;
  dp_forfeit_other_income: string;
  net_business_profit: string;
  personal_cash_out: string;
  po_deposit_liability_balance: string;
  zero_cogs_orders_count: number;
  refund_prior_period_count: number;
  refund_prior_period_amount: string;
  last_completed_order_date?: string | null;
}

export interface PnlDeltaDto {
  abs_delta: string;
  pct_delta: string | null;
}

export interface PnlAnalyticsDto {
  current: ProfitAndLossDto;
  previous: ProfitAndLossDto | null;
  deltas: {
    net_revenue: PnlDeltaDto;
    gross_profit: PnlDeltaDto;
    total_operating_expenses: PnlDeltaDto;
    net_business_profit: PnlDeltaDto;
  } | null;
  margins: {
    gross_margin_pct: string | null;
    net_margin_pct: string | null;
    cogs_ratio_pct: string | null;
    opex_ratio_pct: string | null;
    waste_ratio_pct: string | null;
  };
  granularity: "DAILY" | "MONTHLY";
  active_channel: string | null;
  series: Array<{
    bucket_date: string;
    label: string;
    net_revenue: string;
    direct_cogs: string;
    operating_expenses: string;
    net_profit: string;
  }>;
  by_outlet: Array<{
    outlet_id: string;
    outlet_code: string;
    outlet_name: string;
    orders_count: number;
    net_revenue: string;
    direct_cogs: string;
    gross_profit: string;
    operating_expenses: string;
    net_profit: string;
    net_margin_pct: string | null;
  }>;
  expense_by_category: Array<{
    category_id: string | null;
    category_code: string;
    category_name: string;
    tx_count: number;
    amount: string;
  }>;
  unsettled_gateway_fee_est: string;
}

export interface CashLedgerQueryParams {
  page?: number;
  per_page?: number;
  allocation?: "BISNIS" | "PRIBADI";
  direction?: "IN" | "OUT";
  entry_kind?: CashEntryKind;
  expense_category_id?: string;
  outlet_id?: string;
  search?: string;
  include_reversed?: boolean;
  date_from?: string;
  date_to?: string;
}

export interface PnlQueryParams {
  date_from: string;
  date_to: string;
  outlet_id?: string;
  channel?: string;
  compare?: boolean;
}

function resolveAuth(auth?: TenantAuthOptions): TenantAuthOptions {
  if (auth?.token && auth?.tenantId) return auth;
  const st = useTenantContextStore.getState();
  return {
    token: auth?.token ?? st.accessToken,
    tenantId: auth?.tenantId ?? st.activeTenantId,
  };
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export async function listCashLedger(
  params: CashLedgerQueryParams = {},
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<CashLedgerEntryDto[]>> {
  const qs = buildQuery({
    page: params.page,
    per_page: params.per_page,
    allocation: params.allocation,
    direction: params.direction,
    entry_kind: params.entry_kind,
    expense_category_id: params.expense_category_id,
    outlet_id: params.outlet_id,
    search: params.search,
    include_reversed: params.include_reversed,
    date_from: params.date_from,
    date_to: params.date_to,
  });
  return tenantRequest<CashLedgerEntryDto[]>(`/finance/cash-ledger${qs}`, { method: "GET" }, resolveAuth(auth));
}

export async function getCashLedgerSummary(
  params: Omit<CashLedgerQueryParams, "page" | "per_page" | "include_reversed"> = {},
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<CashLedgerSummaryDto>> {
  const qs = buildQuery({
    allocation: params.allocation,
    direction: params.direction,
    entry_kind: params.entry_kind,
    expense_category_id: params.expense_category_id,
    outlet_id: params.outlet_id,
    search: params.search,
    date_from: params.date_from,
    date_to: params.date_to,
  });
  return tenantRequest<CashLedgerSummaryDto>(`/finance/cash-ledger/summary${qs}`, { method: "GET" }, resolveAuth(auth));
}

export async function getCashLedgerDetail(
  id: string,
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<CashLedgerEntryDto>> {
  return tenantRequest<CashLedgerEntryDto>(`/finance/cash-ledger/${id}`, { method: "GET" }, resolveAuth(auth));
}

export async function createCashLedgerEntry(
  body: CreateCashLedgerRequest,
  idempotencyKey?: string,
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<CashLedgerEntryDto>> {
  const key = idempotencyKey ?? `cash-${crypto.randomUUID()}`;
  return tenantRequest<CashLedgerEntryDto>(
    "/finance/cash-ledger",
    {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: JSON.stringify(body),
    },
    resolveAuth(auth),
  );
}

export async function reverseCashLedgerEntry(
  id: string,
  body: ReverseCashLedgerRequest,
  idempotencyKey?: string,
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<CashLedgerEntryDto>> {
  const key = idempotencyKey ?? `cash-rev-${crypto.randomUUID()}`;
  return tenantRequest<CashLedgerEntryDto>(
    `/finance/cash-ledger/${id}/reverse`,
    {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: JSON.stringify(body),
    },
    resolveAuth(auth),
  );
}

export async function getCashLedgerProofUrl(
  id: string,
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<{ asset_id: string; signed_url: string; expires_in_seconds: number }>> {
  return tenantRequest<{ asset_id: string; signed_url: string; expires_in_seconds: number }>(
    `/finance/cash-ledger/${id}/proof-url`,
    { method: "GET" },
    resolveAuth(auth),
  );
}

export async function uploadCashReceiptToStorage(
  file: File,
  auth?: TenantAuthOptions,
): Promise<{ assetId: string }> {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const mime = file.type || (ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : "image/jpeg");
  const presign = await tenantRequest<{ asset_id: string; upload_url: string }>(
    "/assets/upload-url",
    {
      method: "POST",
      body: JSON.stringify({
        asset_kind: "CASH_RECEIPT",
        ext: ext === "jpg" ? "jpg" : ext,
        mime_type: mime,
        size_bytes: file.size,
      }),
    },
    resolveAuth(auth),
  );
  const putRes = await fetch(presign.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": mime },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(`Gagal mengunggah bukti struk ke penyimpanan privat (HTTP ${putRes.status}).`);
  }
  return { assetId: presign.data.asset_id };
}

export async function getProfitAndLoss(
  params: PnlQueryParams,
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<ProfitAndLossDto>> {
  const qs = buildQuery({
    date_from: params.date_from,
    date_to: params.date_to,
    outlet_id: params.outlet_id,
  });
  return tenantRequest<ProfitAndLossDto>(`/finance/pnl${qs}`, { method: "GET" }, resolveAuth(auth));
}

export async function getPnlAnalytics(
  params: PnlQueryParams,
  auth?: TenantAuthOptions,
): Promise<ApiEnvelope<PnlAnalyticsDto>> {
  const qs = buildQuery({
    date_from: params.date_from,
    date_to: params.date_to,
    outlet_id: params.outlet_id,
    channel: params.channel,
    compare: params.compare,
  });
  return tenantRequest<PnlAnalyticsDto>(`/finance/pnl/analytics${qs}`, { method: "GET" }, resolveAuth(auth));
}
