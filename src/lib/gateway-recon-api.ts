import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface GatewayReconSettlementDto {
  id: string;
  outlet_id?: string | null;
  provider: string;
  payout_date: string;
  bank_reference: string;
  gross_amount: string;
  total_mdr_fee: string;
  total_ppn_fee: string;
  total_fee_amount: string;
  variance_amount: string;
  net_received: string;
  journal_entry_id?: string | null;
  journal_entry_no?: string | null;
  journal_status: string;
  proof_asset_id?: string | null;
  is_reversal: boolean;
  reversal_of_id?: string | null;
  reversed_by_id?: string | null;
  reversal_reason?: string | null;
  created_by_user_id?: string | null;
  created_by_name?: string | null;
  items_count: number;
  created_at: string;
}

export interface GatewayReconItemDetailDto {
  id: string;
  order_payment_id?: string | null;
  order_no?: string | null;
  provider_ref?: string | null;
  gateway_channel_code?: string | null;
  item_kind: string;
  gross_amount: string;
  fee_amount: string;
  ppn_fee_amount: string;
  memo?: string | null;
}

export interface GatewayReconSettlementDetailDto extends GatewayReconSettlementDto {
  items: GatewayReconItemDetailDto[];
}

export interface UnsettledGatewayPaymentDto {
  id: string;
  order_id: string;
  order_no: string;
  outlet_id: string;
  outlet_name: string;
  payment_method_name: string;
  channel_type: string;
  payment_kind: string;
  verification_status: string;
  provider_ref?: string | null;
  gateway_channel_code?: string | null;
  amount: string;
  signed_clearing_amount: string;
  gateway_fee_amount: string;
  paid_at: string;
  days_in_clearing: number;
  clearing_bucket: string;
}

export interface ReconDailyPointDto {
  date: string;
  net_received: string;
  total_fee: string;
  variance_amount: string;
  batch_count: number;
}

export interface ReconProviderBreakdownDto {
  provider: string;
  batch_count: number;
  gross_amount: string;
  total_fee: string;
  net_received: string;
  variance_amount: string;
}

export interface ReconClearingAgingDto {
  bucket: string;
  count: number;
  amount: string;
}

export interface GatewayReconSummaryDto {
  total_batches: number;
  variance_batches: number;
  reversed_batches: number;
  total_gross: string;
  total_fees: string;
  total_net_received: string;
  total_variance: string;
  unsettled_count: number;
  unsettled_amount: string;
  gl_cutover_status: string;
  daily_series: ReconDailyPointDto[];
  by_provider: ReconProviderBreakdownDto[];
  clearing_aging: ReconClearingAgingDto[];
}

export interface CreateSettlementItemV2 {
  order_payment_id?: string | null;
  item_kind: string;
  gross_amount: string;
  fee_amount: string;
  ppn_fee_amount: string;
  memo?: string | null;
}

export interface CreateSettlementV2Request {
  provider: string;
  payout_date: string;
  bank_reference: string;
  net_received: string;
  idempotency_key: string;
  outlet_id?: string | null;
  proof_asset_id?: string | null;
  items: CreateSettlementItemV2[];
}

export interface CsvPreviewRowDto {
  line_no: number;
  item_kind: string;
  reference_code: string;
  matched_order_payment_id?: string | null;
  matched_order_no?: string | null;
  gross_amount: string;
  fee_amount: string;
  ppn_fee_amount: string;
  memo?: string | null;
  status: string;
  error?: string | null;
}

export interface CsvSettlementPreviewDto {
  total_rows: number;
  matched_rows: number;
  unmatched_rows: number;
  error_rows: number;
  rows: CsvPreviewRowDto[];
}

function buildQs(params: Record<string, string | number | boolean | null | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      qs.set(k, String(v).trim());
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export const getReconSummary = (
  auth: TenantAuthOptions,
  params: { date_from?: string; date_to?: string } = {},
) =>
  tenantRequest<GatewayReconSummaryDto>(
    `/finance/reconciliation/summary${buildQs(params)}`,
    { method: "GET" },
    auth,
  );

export const listUnsettledPayments = (
  auth: TenantAuthOptions,
  params: {
    page?: number;
    per_page?: number;
    search?: string;
    channel_type?: string;
    date_from?: string;
    date_to?: string;
    outlet_id?: string | null;
  } = {},
) =>
  tenantRequest<UnsettledGatewayPaymentDto[]>(
    `/finance/reconciliation/unsettled-payments${buildQs(params)}`,
    { method: "GET" },
    auth,
  );

export const listReconSettlements = (
  auth: TenantAuthOptions,
  params: {
    page?: number;
    per_page?: number;
    date_from?: string;
    date_to?: string;
    provider?: string;
    search?: string;
    has_variance?: boolean;
    include_reversed?: boolean;
  } = {},
) =>
  tenantRequest<GatewayReconSettlementDto[]>(
    `/finance/reconciliation/settlements${buildQs(params)}`,
    { method: "GET" },
    auth,
  );

export const getReconSettlementDetail = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<GatewayReconSettlementDetailDto>(
    `/finance/reconciliation/settlements/${id}`,
    { method: "GET" },
    auth,
  );

export const createReconSettlement = (auth: TenantAuthOptions, body: CreateSettlementV2Request) =>
  tenantRequest<{ id: string }>(
    "/finance/reconciliation/settlements",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const reverseReconSettlement = (auth: TenantAuthOptions, id: string, reason: string) =>
  tenantRequest<{ id: string }>(
    `/finance/reconciliation/settlements/${id}/reverse`,
    { method: "POST", body: JSON.stringify({ reason }) },
    auth,
  );

export const getSettlementProofUrl = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<{ asset_id: string; signed_url: string; expires_in_seconds: number }>(
    `/finance/reconciliation/settlements/${id}/proof-url`,
    { method: "GET" },
    auth,
  );

export const previewSettlementCsv = (auth: TenantAuthOptions, csvContent: string) =>
  tenantRequest<CsvSettlementPreviewDto>(
    "/finance/reconciliation/settlements/import-csv-preview",
    { method: "POST", body: JSON.stringify({ csv_content: csvContent }) },
    auth,
  );
