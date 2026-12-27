import { tenantRequest, type TenantAuthOptions } from "../../../lib/api-client";

export type GatewayProviderId = "MIDTRANS" | "XENDIT" | "ESPAY";
export type GatewayEnvId = "SANDBOX" | "PRODUCTION";
export type GatewayCheckoutMode = "HOSTED" | "CORE_API";
export type GatewayFeeBearer = "CUSTOMER" | "MERCHANT" | "SPLIT";
export type GatewayFeeCalcMode = "FLAT" | "PERCENT" | "MIXED";

export interface EndpointInfoDto {
  label: string;
  url: string;
}

export interface ChannelRuleDto {
  channel_code: string;
  label: string;
  category: string;
  is_enabled: boolean;
  fee_mode: GatewayFeeCalcMode;
  flat_fee_amount: string;
  percent_fee_rate: string;
  include_ppn: boolean;
  payment_method_id?: string | null;
  sort_order: number;
}

export interface GatewaySlotDto {
  id?: string | null;
  provider: GatewayProviderId;
  environment: GatewayEnvId;
  is_configured: boolean;
  is_enabled: boolean;
  is_active_primary: boolean;
  kyc_status: string;
  key_version: number;
  checkout_mode: GatewayCheckoutMode;
  merchant_id?: string | null;
  public_client_key?: string | null;
  has_api_key: boolean;
  has_webhook_secret: boolean;
  has_signature_key: boolean;
  has_callback_password: boolean;
  api_key_hint?: string | null;
  webhook_secret_hint?: string | null;
  signature_key_hint?: string | null;
  callback_password_hint?: string | null;
  fee_bearer: GatewayFeeBearer;
  fee_split_merchant_pct: string;
  fee_tax_rate_percent: string;
  expiry_minutes: number;
  auto_confirm_order: boolean;
  last_tested_at?: string | null;
  last_test_status?: string | null;
  last_test_latency_ms?: number | null;
  last_test_message?: string | null;
  updated_at?: string | null;
  endpoints: EndpointInfoDto[];
  channels: ChannelRuleDto[];
}

export interface ManualTransferMethodDto {
  id: string;
  code: string;
  name: string;
  channel_type: string;
  account_number?: string | null;
  account_holder?: string | null;
  is_active: boolean;
}

export interface ManualTransferStatusDto {
  active_count: number;
  total_count: number;
  is_enabled: boolean;
  methods: ManualTransferMethodDto[];
}

export interface GatewayOverviewDto {
  active_primary: [string, string] | null;
  manual_transfer: ManualTransferStatusDto;
  slots: GatewaySlotDto[];
}

export interface WebhookOnceDto {
  provider: string;
  environment: string;
  webhook_token: string;
  webhook_url_once: string;
  espay_inquiry_url_once?: string | null;
  espay_notify_url_once?: string | null;
  key_version: number;
}

export interface ConnectionPingResult {
  success: boolean;
  status: string;
  http_status: number;
  latency_ms: number;
  message: string;
  endpoint_checked: string;
}

export interface FeeBreakdownDto {
  net_order_amount: string;
  raw_fee_before_rounding: string;
  total_gateway_fee: string;
  customer_fee_amount: string;
  merchant_fee_amount: string;
  customer_total_charge: string;
  merchant_net_received: string;
  effective_tax_rate_percent: string;
}

export interface GatewayWebhookLogDto {
  id: string;
  provider: string;
  environment: string;
  direction: string;
  event_type: string;
  order_no?: string | null;
  http_status: number;
  latency_ms?: number | null;
  signature_valid?: boolean | null;
  idempotency_key?: string | null;
  payload_masked_json: Record<string, unknown>;
  error_summary?: string | null;
  created_at: string;
}

export interface SlotDraftState {
  is_enabled: boolean;
  set_as_primary: boolean;
  checkout_mode: GatewayCheckoutMode;
  merchant_id: string;
  public_client_key: string;
  api_key: string;
  webhook_secret: string;
  signature_key: string;
  callback_password: string;
  fee_bearer: GatewayFeeBearer;
  fee_split_merchant_pct: string;
  fee_tax_rate_percent: string;
  expiry_hours: string;
  auto_confirm_order: boolean;
  channels: ChannelRuleDto[];
}

export const PROVIDER_META: Record<
  GatewayProviderId,
  { name: string; short: string; description: string; accent: string }
> = {
  MIDTRANS: {
    name: "Midtrans",
    short: "MT",
    description: "Snap Popup & Core API (QRIS, VA, GoPay, ShopeePay)",
    accent: "bg-[var(--info-bg)] text-[var(--info-fg)] border-[var(--info)]/30",
  },
  XENDIT: {
    name: "Xendit",
    short: "XD",
    description: "Hosted Invoice, QRIS Dinamis, E-Wallet & Callback VA",
    accent: "bg-[var(--primary)]/15 text-[var(--primary)] border-[var(--primary)]/30",
  },
  ESPAY: {
    name: "Espay",
    short: "ES",
    description: "Direct API SendInvoice, VA, QRIS & Embed Kit (Dual Callback)",
    accent: "bg-[var(--success-bg)] text-[var(--success-fg)] border-[var(--success)]/30",
  },
};

export const PROVIDER_LIST: GatewayProviderId[] = ["MIDTRANS", "XENDIT", "ESPAY"];
export const ENV_LIST: GatewayEnvId[] = ["SANDBOX", "PRODUCTION"];

export function slotToDraft(slot: GatewaySlotDto): SlotDraftState {
  return {
    is_enabled: slot.is_enabled,
    set_as_primary: slot.is_active_primary,
    checkout_mode: slot.checkout_mode,
    merchant_id: slot.merchant_id ?? "",
    public_client_key: slot.public_client_key ?? "",
    api_key: "",
    webhook_secret: "",
    signature_key: "",
    callback_password: "",
    fee_bearer: slot.fee_bearer,
    fee_split_merchant_pct: slot.fee_split_merchant_pct,
    fee_tax_rate_percent: slot.fee_tax_rate_percent,
    expiry_hours: String(Math.max(1, Math.round(slot.expiry_minutes / 60))),
    auto_confirm_order: slot.auto_confirm_order,
    channels: slot.channels.map((c) => ({ ...c })),
  };
}

export function formatIdrNum(raw: string | number): string {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return "Rp 0";
  return `Rp ${Math.round(n).toLocaleString("id-ID")}`;
}

/**
 * Pure preview helper mirroring `craftelist-core/src/gateway_fee.rs` exact CEIL gross-up math.
 * Authoritative checkout totals are always computed server-side in Rust (`rust_decimal`).
 */
export function previewGrossUpFee(
  netAmount: number,
  rule: Pick<ChannelRuleDto, "fee_mode" | "flat_fee_amount" | "percent_fee_rate" | "include_ppn">,
  taxRatePercent: number,
): number {
  if (!Number.isFinite(netAmount) || netAmount <= 0) return 0;
  const mult = rule.include_ppn ? 1 + Math.max(0, taxRatePercent) / 100 : 1;
  const f =
    rule.fee_mode === "FLAT" || rule.fee_mode === "MIXED"
      ? (Number(rule.flat_fee_amount) || 0) * mult
      : 0;
  const r =
    rule.fee_mode === "PERCENT" || rule.fee_mode === "MIXED"
      ? ((Number(rule.percent_fee_rate) || 0) / 100) * mult
      : 0;
  if (r >= 0.5) return 0;
  const raw = (netAmount + f) / (1 - r) - netAmount;
  return Math.max(0, Math.ceil(raw - 1e-9));
}

export function checkKeyPrefixWarning(
  provider: GatewayProviderId,
  environment: GatewayEnvId,
  field: "client_key" | "api_key",
  value: string,
): string | null {
  const v = value.trim();
  if (!v) return null;
  const isProd = environment === "PRODUCTION";
  if (provider === "MIDTRANS") {
    if (field === "client_key" && !isProd && !v.startsWith("SB-Mid-client-"))
      return "Sandbox wajib diawali SB-Mid-client-.";
    if (field === "client_key" && isProd && (!v.startsWith("Mid-client-") || v.startsWith("SB-")))
      return "Production wajib diawali Mid-client- (tanpa SB-).";
    if (field === "api_key" && !isProd && !v.startsWith("SB-Mid-server-"))
      return "Sandbox wajib diawali SB-Mid-server-.";
    if (field === "api_key" && isProd && (!v.startsWith("Mid-server-") || v.startsWith("SB-")))
      return "Production wajib diawali Mid-server- (tanpa SB-).";
  }
  if (provider === "XENDIT") {
    if (field === "client_key" && !isProd && !v.startsWith("xnd_public_development_"))
      return "Sandbox wajib diawali xnd_public_development_.";
    if (field === "client_key" && isProd && !v.startsWith("xnd_public_production_"))
      return "Production wajib diawali xnd_public_production_.";
    if (field === "api_key" && !isProd && !v.startsWith("xnd_development_"))
      return "Sandbox wajib diawali xnd_development_.";
    if (field === "api_key" && isProd && !v.startsWith("xnd_production_"))
      return "Production wajib diawali xnd_production_.";
  }
  return null;
}

export const gatewayApi = {
  overview: (auth: TenantAuthOptions) =>
    tenantRequest<GatewayOverviewDto>("/settings/payment-gateway/overview", { method: "GET" }, auth),
  saveSlot: (
    auth: TenantAuthOptions,
    provider: GatewayProviderId,
    environment: GatewayEnvId,
    draft: SlotDraftState,
  ) => {
    const expiryMinutes = Math.min(10080, Math.max(15, (Number(draft.expiry_hours) || 24) * 60));
    return tenantRequest<{
      id: string;
      provider: string;
      environment: string;
      key_version: number;
      webhook_once?: WebhookOnceDto | null;
    }>(
      `/settings/payment-gateway/slots/${provider}/${environment}`,
      {
        method: "PUT",
        body: JSON.stringify({
          is_enabled: draft.is_enabled,
          set_as_primary: draft.set_as_primary,
          checkout_mode: draft.checkout_mode,
          merchant_id: draft.merchant_id.trim() || undefined,
          public_client_key: draft.public_client_key.trim() || undefined,
          api_key: draft.api_key.trim() || undefined,
          webhook_secret: draft.webhook_secret.trim() || undefined,
          signature_key: draft.signature_key.trim() || undefined,
          callback_password: draft.callback_password.trim() || undefined,
          fee_bearer: draft.fee_bearer,
          fee_split_merchant_pct: draft.fee_split_merchant_pct,
          fee_tax_rate_percent: draft.fee_tax_rate_percent,
          expiry_minutes: expiryMinutes,
          auto_confirm_order: draft.auto_confirm_order,
          channels: draft.channels.map((c) => ({
            channel_code: c.channel_code,
            is_enabled: c.is_enabled,
            fee_mode: c.fee_mode,
            flat_fee_amount: c.flat_fee_amount,
            percent_fee_rate: c.percent_fee_rate,
            include_ppn: c.include_ppn,
            payment_method_id: c.payment_method_id ?? null,
          })),
        }),
      },
      auth,
    );
  },
  testConnection: (auth: TenantAuthOptions, provider: GatewayProviderId, environment: GatewayEnvId) =>
    tenantRequest<ConnectionPingResult>(
      `/settings/payment-gateway/slots/${provider}/${environment}/test-connection`,
      { method: "POST" },
      auth,
    ),
  resetFees: (auth: TenantAuthOptions, provider: GatewayProviderId, environment: GatewayEnvId) =>
    tenantRequest<GatewayOverviewDto>(
      `/settings/payment-gateway/slots/${provider}/${environment}/reset-fees`,
      { method: "POST" },
      auth,
    ),
  rotateToken: (auth: TenantAuthOptions, provider: GatewayProviderId, environment: GatewayEnvId) =>
    tenantRequest<WebhookOnceDto>(
      `/settings/payment-gateway/slots/${provider}/${environment}/rotate-webhook-token`,
      { method: "POST" },
      auth,
    ),
  toggleManualTransfer: (auth: TenantAuthOptions, isEnabled: boolean) =>
    tenantRequest<GatewayOverviewDto>(
      "/settings/payment-gateway/manual-transfer",
      { method: "PATCH", body: JSON.stringify({ is_enabled: isEnabled }) },
      auth,
    ),
  simulateFee: (
    auth: TenantAuthOptions,
    payload: {
      net_order_amount: string;
      fee_mode: GatewayFeeCalcMode;
      flat_fee_amount: string;
      percent_fee_rate: string;
      include_ppn: boolean;
      tax_rate_percent: string;
      fee_bearer: GatewayFeeBearer;
      split_merchant_pct?: string;
    },
  ) =>
    tenantRequest<FeeBreakdownDto>(
      "/settings/payment-gateway/simulate-fee",
      { method: "POST", body: JSON.stringify(payload) },
      auth,
    ),
  logs: (
    auth: TenantAuthOptions,
    params: { page?: number; perPage?: number; provider?: string; direction?: string },
  ) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.perPage) qs.set("per_page", String(params.perPage));
    if (params.provider) qs.set("provider", params.provider);
    if (params.direction) qs.set("direction", params.direction);
    return tenantRequest<GatewayWebhookLogDto[]>(
      `/settings/payment-gateway/logs?${qs.toString()}`,
      { method: "GET" },
      auth,
    );
  },
};
