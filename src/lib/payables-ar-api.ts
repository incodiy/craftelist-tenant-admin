import { tenantRequest, type ApiEnvelope, type TenantAuthOptions } from "./api-client";

export interface AgingBucketDto {
  bucket: string;
  label: string;
  count: number;
  amount: string;
}

export interface TopCounterpartyDto {
  id: string;
  name: string;
  count: number;
  amount: string;
}

export interface SupplierPayablesSummaryV2 {
  unpaid_count: number;
  overdue_count: number;
  partial_count: number;
  tempo_count: number;
  total_balance_due: string;
  overdue_balance_due: string;
  nearest_due_date: string | null;
  aging_buckets: AgingBucketDto[];
  top_suppliers: TopCounterpartyDto[];
}

export interface SupplierPaymentV2 {
  id: string;
  purchase_order_id: string;
  payment_method_id: string;
  payment_method_name: string | null;
  amount: string;
  paid_at: string;
  proof_asset_id: string | null;
  notes: string | null;
  idempotency_key: string;
  is_reversal: boolean;
  reversal_of_id: string | null;
  reversed_by_id: string | null;
  reversal_reason: string | null;
  created_by_user_id: string | null;
  created_by_name: string | null;
  cumulative_paid_after: string;
  resulting_payment_status: string;
  remaining_balance: string;
}

export interface ReceivableItemDto {
  id: string;
  outlet_id: string | null;
  outlet_name: string | null;
  customer_id: string;
  customer_name: string;
  order_id: string | null;
  order_no: string | null;
  invoice_no: string;
  due_date: string;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
  status: string;
  effective_status: string;
  is_overdue: boolean;
  days_overdue: number;
  aging_bucket: string;
  notes: string | null;
  created_by_user_id: string | null;
  created_by_name: string | null;
  created_at: string;
}

export interface ReceivablePaymentDto {
  id: string;
  receivable_id: string;
  payment_method_id: string;
  payment_method_name: string | null;
  amount: string;
  paid_at: string;
  proof_asset_id: string | null;
  notes: string | null;
  idempotency_key: string;
  is_reversal: boolean;
  reversal_of_id: string | null;
  reversed_by_id: string | null;
  reversal_reason: string | null;
  created_by_user_id: string | null;
  created_by_name: string | null;
  cumulative_paid_after: string;
  resulting_status: string;
  remaining_balance: string;
}

export interface ReceivableDetailDto {
  receivable: ReceivableItemDto;
  payments: ReceivablePaymentDto[];
}

export interface ReceivablesSummaryDto {
  open_count: number;
  overdue_count: number;
  total_balance_due: string;
  overdue_balance_due: string;
  nearest_due_date: string | null;
  aging_buckets: AgingBucketDto[];
  top_customers: TopCounterpartyDto[];
}

export interface PoReceivableItemDto {
  order_id: string;
  order_no: string;
  outlet_name: string;
  customer_name: string;
  status: string;
  pickup_date: string | null;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
}

export interface KasbonReceivableItemDto {
  id: string;
  employee_name: string;
  outlet_name: string | null;
  amount: string;
  remaining_balance: string;
  installment_amount: string;
  disbursed_at: string | null;
}

export interface PayablesArOverviewDto {
  can_view_payables: boolean;
  can_view_receivables: boolean;
  can_view_kasbon: boolean;
  payables_summary: SupplierPayablesSummaryV2 | null;
  receivables_summary: ReceivablesSummaryDto | null;
  po_receivables_total: string;
  po_receivables_count: number;
  po_receivables: PoReceivableItemDto[];
  kasbon_total: string;
  kasbon_count: number;
  kasbon_items: KasbonReceivableItemDto[];
  net_position: string;
}

export interface SignedProofUrlDto {
  asset_id: string;
  signed_url: string;
  expires_in_seconds: number;
}

export interface InvoiceNoCheckDto {
  invoice_no: string;
  is_available: boolean;
  suggested_invoice_no: string;
}

function buildQs(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const getPayablesArOverview = (outletId?: string, auth?: TenantAuthOptions) =>
  tenantRequest<PayablesArOverviewDto>(`/finance/payables-ar/overview${buildQs({ outlet_id: outletId })}`, {}, auth);

export const getPayablesSummaryV2 = (outletId?: string) =>
  tenantRequest<SupplierPayablesSummaryV2>(`/purchases/payables/summary${buildQs({ outlet_id: outletId })}`);

export const listSupplierPaymentsV2 = (purchaseId: string) =>
  tenantRequest<SupplierPaymentV2[]>(`/purchases/${purchaseId}/payments`);

export const reverseSupplierPayment = (purchaseId: string, paymentId: string, reason: string) =>
  tenantRequest<SupplierPaymentV2>(`/purchases/${purchaseId}/payments/${paymentId}/reverse`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });

export const getSupplierPaymentProofUrl = (purchaseId: string, paymentId: string) =>
  tenantRequest<SignedProofUrlDto>(`/purchases/${purchaseId}/payments/${paymentId}/proof-url`);

export const listReceivablesV2 = (params: {
  page?: number;
  per_page?: number;
  outlet_id?: string;
  search?: string;
  overdue_only?: boolean;
  include_settled?: boolean;
  aging_bucket?: string;
  due_from?: string;
  due_to?: string;
}): Promise<ApiEnvelope<ReceivableItemDto[]>> =>
  tenantRequest<ReceivableItemDto[]>(`/finance/receivables${buildQs(params)}`);

export const getReceivablesSummary = (outletId?: string) =>
  tenantRequest<ReceivablesSummaryDto>(`/finance/receivables/summary${buildQs({ outlet_id: outletId })}`);

export const getReceivableDetail = (id: string) =>
  tenantRequest<ReceivableDetailDto>(`/finance/receivables/${id}`);

export const checkReceivableInvoiceNo = (invoiceNo: string) =>
  tenantRequest<InvoiceNoCheckDto>(`/finance/receivables/check-invoice-no${buildQs({ invoice_no: invoiceNo })}`);

export const createReceivableV2 = (body: {
  customer_id: string;
  outlet_id?: string | null;
  order_id?: string | null;
  invoice_no: string;
  due_date: string;
  total_amount: string;
  notes?: string | null;
}) =>
  tenantRequest<{ id: string }>("/finance/receivables", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const updateReceivableV2 = (
  id: string,
  body: { due_date?: string; notes?: string; clear_notes?: boolean },
) =>
  tenantRequest<null>(`/finance/receivables/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });

export const recordReceivablePayment = (
  id: string,
  body: {
    payment_method_id: string;
    amount: string;
    paid_at?: string;
    proof_asset_id?: string | null;
    notes?: string | null;
  },
  idempotencyKey: string,
) =>
  tenantRequest<ReceivablePaymentDto>(`/finance/receivables/${id}/payments`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(body),
  });

export const reverseReceivablePayment = (receivableId: string, paymentId: string, reason: string) =>
  tenantRequest<ReceivablePaymentDto>(`/finance/receivables/${receivableId}/payments/${paymentId}/reverse`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });

export const getReceivablePaymentProofUrl = (receivableId: string, paymentId: string) =>
  tenantRequest<SignedProofUrlDto>(`/finance/receivables/${receivableId}/payments/${paymentId}/proof-url`);

export const writeOffReceivable = (id: string, reason: string) =>
  tenantRequest<null>(`/finance/receivables/${id}/write-off`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });

export async function uploadPaymentProofToStorage(
  file: File,
  auth?: TenantAuthOptions,
): Promise<{ assetId: string }> {
  const rawExt = (file.name.split(".").pop() ?? "").toLowerCase();
  const ext = rawExt === "jpeg" ? "jpeg" : rawExt === "jpg" ? "jpg" : rawExt;
  const mime =
    file.type || (ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : "image/jpeg");
  const presign = await tenantRequest<{ asset_id: string; upload_url: string }>(
    "/assets/upload-url",
    {
      method: "POST",
      body: JSON.stringify({
        asset_kind: "PAYMENT_PROOF",
        ext,
        mime_type: mime,
        size_bytes: file.size,
      }),
    },
    auth,
  );
  const putRes = await fetch(presign.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": mime },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(`Gagal mengunggah bukti pembayaran ke penyimpanan privat (HTTP ${putRes.status}).`);
  }
  return { assetId: presign.data.asset_id };
}

