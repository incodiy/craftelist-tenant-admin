import { tenantRequest, type TenantAuthOptions } from "./api-client";

export interface ChartOfAccountDto {
  id: string;
  code: string;
  name: string;
  account_type: string;
  parent_id: string | null;
  normal_balance: string;
  is_system_account: boolean;
  is_active: boolean;
}

export interface AccountMappingRuleDto {
  id: string;
  event_type: string;
  outlet_id: string | null;
  debit_account_id: string;
  debit_account_code: string;
  debit_account_name: string;
  credit_account_id: string;
  credit_account_code: string;
  credit_account_name: string;
}

export interface FiscalPeriodDto {
  id: string;
  period_year: number;
  period_month: number;
  status: "OPEN" | "CLOSED";
  gl_cutover_status: "PENDING_CUTOVER" | "ACTIVE";
  gl_cutover_date: string | null;
  closed_at: string | null;
}

export interface CutoverSummaryDto {
  gl_cutover_status: "PENDING_CUTOVER" | "ACTIVE";
  inventory_lots_value: string;
  capex_assets_cost: string;
  unpaid_tempo_po_amount: string;
  active_cash_advances: string;
  unsettled_gateway_amount: string;
}

export interface JournalLineDto {
  id: string;
  account_id: string;
  account_code: string;
  account_name: string;
  outlet_id: string | null;
  debit: string;
  credit: string;
  memo: string | null;
}

export interface JournalEntryDto {
  id: string;
  entry_no: string;
  entry_date: string;
  entry_source: string;
  status: "DRAFT" | "POSTED" | "REVERSED";
  reversal_of_entry_id: string | null;
  description: string;
  posted_at: string | null;
  created_at: string;
  lines: JournalLineDto[];
}

export interface TrialBalanceRowDto {
  account_id: string;
  code: string;
  name: string;
  account_type: string;
  total_debit: string;
  total_credit: string;
  ending_balance: string;
}

export interface InventoryGlReconciliationDto {
  inventory_lots_value: string;
  gl_inventory_balance: string;
  variance: string;
}

export interface AssetDepreciationRunDto {
  id: string;
  capex_asset_id: string;
  asset_name: string;
  period_year: number;
  period_month: number;
  amount: string;
  journal_entry_id: string | null;
}

export interface RecurringExpenseDto {
  id: string;
  outlet_id: string | null;
  expense_category_id: string;
  category_name: string;
  name: string;
  amount: string;
  cadence: string;
  next_run_date: string;
  is_active: boolean;
}

export interface CustomerReceivableDto {
  id: string;
  customer_id: string;
  customer_name: string;
  invoice_no: string;
  due_date: string;
  total_amount: string;
  paid_amount: string;
  status: string;
  notes: string | null;
}

export interface GatewaySettlementDto {
  id: string;
  provider: string;
  payout_date: string;
  bank_reference: string;
  gross_amount: string;
  total_mdr_fee: string;
  total_ppn_fee: string;
  variance_amount: string;
  net_received: string;
  journal_entry_id: string | null;
  items_count: number;
  created_at: string;
}

export const provisionGlCoa = (auth: TenantAuthOptions) =>
  tenantRequest<{ accounts_count: number }>("/finance/gl/provision", { method: "POST" }, auth);

export const listCoa = (auth: TenantAuthOptions) =>
  tenantRequest<ChartOfAccountDto[]>("/finance/gl/coa", { method: "GET" }, auth);

export const listMappings = (auth: TenantAuthOptions) =>
  tenantRequest<AccountMappingRuleDto[]>("/finance/gl/mappings", { method: "GET" }, auth);

export const listPeriods = (auth: TenantAuthOptions) =>
  tenantRequest<FiscalPeriodDto[]>("/finance/gl/periods", { method: "GET" }, auth);

export const closePeriod = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/finance/gl/periods/${id}/close`, { method: "POST" }, auth);

export const getCutover = (auth: TenantAuthOptions) =>
  tenantRequest<CutoverSummaryDto>("/finance/gl/cutover", { method: "GET" }, auth);

export const activateCutover = (
  auth: TenantAuthOptions,
  body: {
    period_year: number;
    period_month: number;
    cutover_date: string;
    opening_cash_balance: string;
    idempotency_key: string;
  },
) =>
  tenantRequest<{ journal_entry_id: string }>(
    "/finance/gl/cutover",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const listJournals = (auth: TenantAuthOptions) =>
  tenantRequest<JournalEntryDto[]>("/finance/gl/journals", { method: "GET" }, auth);

export const createJournal = (auth: TenantAuthOptions, body: Record<string, unknown>) =>
  tenantRequest<{ id: string }>("/finance/gl/journals", { method: "POST", body: JSON.stringify(body) }, auth);

export const reverseJournal = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<{ id: string }>(`/finance/gl/journals/${id}/reverse`, { method: "POST" }, auth);

export const getTrialBalance = (auth: TenantAuthOptions) =>
  tenantRequest<TrialBalanceRowDto[]>("/finance/gl/trial-balance", { method: "GET" }, auth);

export const getInventoryReconciliation = (auth: TenantAuthOptions) =>
  tenantRequest<InventoryGlReconciliationDto>("/finance/gl/inventory-reconciliation", { method: "GET" }, auth);

export const listDepreciations = (auth: TenantAuthOptions) =>
  tenantRequest<AssetDepreciationRunDto[]>("/finance/gl/depreciations", { method: "GET" }, auth);

export const runMonthlyDepreciation = (
  auth: TenantAuthOptions,
  body: { period_year: number; period_month: number },
) =>
  tenantRequest<{ processed_assets: number }>(
    "/finance/gl/depreciations",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const listRecurringExpenses = (auth: TenantAuthOptions) =>
  tenantRequest<RecurringExpenseDto[]>("/finance/gl/recurring-expenses", { method: "GET" }, auth);

export const listReceivables = (auth: TenantAuthOptions) =>
  tenantRequest<CustomerReceivableDto[]>("/finance/gl/receivables", { method: "GET" }, auth);

export const payReceivable = (auth: TenantAuthOptions, id: string, amount: string) =>
  tenantRequest<null>(
    `/finance/gl/receivables/${id}/pay`,
    { method: "POST", body: JSON.stringify({ amount }) },
    auth,
  );

export const listGatewaySettlements = (auth: TenantAuthOptions) =>
  tenantRequest<GatewaySettlementDto[]>("/finance/reconciliation/settlements", { method: "GET" }, auth);

export const createGatewaySettlement = (auth: TenantAuthOptions, body: Record<string, unknown>) =>
  tenantRequest<{ id: string }>(
    "/finance/reconciliation/settlements",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );
