import type { components } from "@/types/api";
import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type ChartOfAccountDto = components["schemas"]["ChartOfAccountDto"];
export type AccountMappingRuleDto = components["schemas"]["AccountMappingRuleDto"];
export type FiscalPeriodDto = components["schemas"]["FiscalPeriodDto"];
export type CutoverSummaryDto = components["schemas"]["CutoverSummaryDto"];
export type JournalLineDto = components["schemas"]["JournalLineDto"];
export type JournalLineInputDto = components["schemas"]["JournalLineInputDto"];
export type JournalEntryDto = components["schemas"]["JournalEntryDto"];
export type CreateJournalRequest = components["schemas"]["CreateJournalRequest"];
export type ReverseJournalRequest = components["schemas"]["ReverseJournalRequest"];
export type TrialBalanceRowDto = components["schemas"]["TrialBalanceRowDto"];
export type TrialBalanceSummaryDto = components["schemas"]["TrialBalanceSummaryDto"];
export type TrialBalancePayloadDto = components["schemas"]["TrialBalancePayloadDto"];
export type InventoryGlReconciliationDto = components["schemas"]["InventoryGlReconciliationDto"];
export type YearEndClosingPreviewDto = components["schemas"]["YearEndClosingPreviewDto"];
export type YearEndClosingRunDto = components["schemas"]["YearEndClosingRunDto"];
export type RunYearEndClosingRequest = components["schemas"]["RunYearEndClosingRequest"];
export type AssetDepreciationRunDto = components["schemas"]["AssetDepreciationRunDto"];
export type RecurringExpenseDto = components["schemas"]["RecurringExpenseDto"];
export type CustomerReceivableDto = components["schemas"]["CustomerReceivableDto"];
export type GatewaySettlementDto = components["schemas"]["GatewaySettlementDto"];
export type AccountLedgerLineDto = components["schemas"]["AccountLedgerLineDto"];
export type GatewaySettlementItemDto = components["schemas"]["GatewaySettlementItemDto"];
export type GatewaySettlementDetailDto = components["schemas"]["GatewaySettlementDetailDto"];

export interface JournalListParams {
  page?: number;
  per_page?: number;
  date_from?: string;
  date_to?: string;
  status?: string;
  entry_source?: string;
  search?: string;
  outlet_id?: string | null;
}

export interface TrialBalanceParams {
  date_from?: string;
  date_to?: string;
  outlet_id?: string | null;
}

function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      qs.set(k, String(v).trim());
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export const provisionGlCoa = (auth: TenantAuthOptions) =>
  tenantRequest<{ accounts_count: number }>("/finance/gl/provision", { method: "POST" }, auth);

export const listCoa = (auth: TenantAuthOptions) =>
  tenantRequest<ChartOfAccountDto[]>("/finance/gl/coa", { method: "GET" }, auth);

export const createCoaAccount = (
  auth: TenantAuthOptions,
  body: components["schemas"]["CreateAccountRequest"],
) => tenantRequest<ChartOfAccountDto>("/finance/gl/coa", { method: "POST", body: JSON.stringify(body) }, auth);

export const updateCoaAccount = (
  auth: TenantAuthOptions,
  id: string,
  body: components["schemas"]["UpdateAccountRequest"],
) => tenantRequest<null>(`/finance/gl/coa/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const listMappings = (auth: TenantAuthOptions) =>
  tenantRequest<AccountMappingRuleDto[]>("/finance/gl/mappings", { method: "GET" }, auth);

export const upsertMappingRule = (
  auth: TenantAuthOptions,
  body: components["schemas"]["UpsertMappingRuleRequest"],
) => tenantRequest<null>("/finance/gl/mappings", { method: "POST", body: JSON.stringify(body) }, auth);

export const listPeriods = (auth: TenantAuthOptions) =>
  tenantRequest<FiscalPeriodDto[]>("/finance/gl/periods", { method: "GET" }, auth);

export const closePeriod = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/finance/gl/periods/${id}/close`, { method: "POST" }, auth);

export const getCutover = (auth: TenantAuthOptions) =>
  tenantRequest<CutoverSummaryDto>("/finance/gl/cutover", { method: "GET" }, auth);

export const activateCutover = (
  auth: TenantAuthOptions,
  body: components["schemas"]["ActivateCutoverRequest"],
) =>
  tenantRequest<{ journal_entry_id: string }>(
    "/finance/gl/cutover",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const previewYearEndClosing = (auth: TenantAuthOptions, fiscalYear: number) =>
  tenantRequest<YearEndClosingPreviewDto>(
    `/finance/gl/year-end-close/preview${buildQuery({ fiscal_year: fiscalYear })}`,
    { method: "GET" },
    auth,
  );

export const listYearEndClosings = (auth: TenantAuthOptions) =>
  tenantRequest<YearEndClosingRunDto[]>("/finance/gl/year-end-close", { method: "GET" }, auth);

export const runYearEndClosing = (auth: TenantAuthOptions, body: RunYearEndClosingRequest) =>
  tenantRequest<YearEndClosingRunDto>(
    "/finance/gl/year-end-close",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const listJournals = (auth: TenantAuthOptions, params: JournalListParams = {}) =>
  tenantRequest<JournalEntryDto[]>(
    `/finance/gl/journals${buildQuery({
      page: params.page ?? 1,
      per_page: params.per_page ?? 20,
      date_from: params.date_from,
      date_to: params.date_to,
      status: params.status,
      entry_source: params.entry_source,
      search: params.search,
      outlet_id: params.outlet_id,
    })}`,
    { method: "GET" },
    auth,
  );

export const createJournal = (auth: TenantAuthOptions, body: CreateJournalRequest) =>
  tenantRequest<{ id: string }>("/finance/gl/journals", { method: "POST", body: JSON.stringify(body) }, auth);

export const postDraftJournal = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/finance/gl/journals/${id}/post`, { method: "POST" }, auth);

export const deleteDraftJournal = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/finance/gl/journals/${id}`, { method: "DELETE" }, auth);

export const reverseJournal = (auth: TenantAuthOptions, id: string, body: ReverseJournalRequest) =>
  tenantRequest<{ id: string }>(
    `/finance/gl/journals/${id}/reverse`,
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const getTrialBalance = (auth: TenantAuthOptions, params: TrialBalanceParams = {}) =>
  tenantRequest<TrialBalancePayloadDto>(
    `/finance/gl/trial-balance${buildQuery({
      date_from: params.date_from,
      date_to: params.date_to,
      outlet_id: params.outlet_id,
    })}`,
    { method: "GET" },
    auth,
  );

export const getInventoryReconciliation = (auth: TenantAuthOptions, outletId?: string | null) =>
  tenantRequest<InventoryGlReconciliationDto>(
    `/finance/gl/inventory-reconciliation${buildQuery({ outlet_id: outletId })}`,
    { method: "GET" },
    auth,
  );

export const getAccountLedger = (
  auth: TenantAuthOptions,
  accountId: string,
  opts: { page?: number; perPage?: number; date_from?: string; date_to?: string } = {},
) =>
  tenantRequest<AccountLedgerLineDto[]>(
    `/finance/gl/accounts/${accountId}/ledger${buildQuery({
      page: opts.page ?? 1,
      per_page: opts.perPage ?? 20,
      date_from: opts.date_from,
      date_to: opts.date_to,
    })}`,
    { method: "GET" },
    auth,
  );

export const listDepreciations = (auth: TenantAuthOptions) =>
  tenantRequest<AssetDepreciationRunDto[]>("/finance/gl/depreciations", { method: "GET" }, auth);

export const runMonthlyDepreciation = (
  auth: TenantAuthOptions,
  body: components["schemas"]["RunDepreciationRequest"],
) =>
  tenantRequest<{ processed_assets: number; skipped_assets?: number; total_amount?: string }>(
    "/finance/gl/depreciations",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const listRecurringExpenses = (auth: TenantAuthOptions) =>
  tenantRequest<RecurringExpenseDto[]>("/finance/gl/recurring-expenses", { method: "GET" }, auth);

export const getRecurringExpense = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<RecurringExpenseDto>(`/finance/gl/recurring-expenses/${id}`, { method: "GET" }, auth);

export const createRecurringExpense = (
  auth: TenantAuthOptions,
  body: components["schemas"]["CreateRecurringExpenseRequest"],
) => tenantRequest<{ id: string }>("/finance/gl/recurring-expenses", { method: "POST", body: JSON.stringify(body) }, auth);

export const updateRecurringExpense = (
  auth: TenantAuthOptions,
  id: string,
  body: components["schemas"]["UpdateRecurringExpenseRequest"],
) => tenantRequest<null>(`/finance/gl/recurring-expenses/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const deleteRecurringExpense = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<null>(`/finance/gl/recurring-expenses/${id}`, { method: "DELETE" }, auth);

export const listReceivables = (auth: TenantAuthOptions) =>
  tenantRequest<CustomerReceivableDto[]>("/finance/gl/receivables", { method: "GET" }, auth);

export const payReceivable = (
  auth: TenantAuthOptions,
  id: string,
  body: components["schemas"]["PayReceivableRequest"],
) =>
  tenantRequest<null>(
    `/finance/gl/receivables/${id}/pay`,
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );

export const updateReceivable = (
  auth: TenantAuthOptions,
  id: string,
  body: components["schemas"]["UpdateReceivableRequest"],
) => tenantRequest<null>(`/finance/gl/receivables/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth);

export const listGatewaySettlements = (auth: TenantAuthOptions) =>
  tenantRequest<GatewaySettlementDto[]>("/finance/reconciliation/settlements", { method: "GET" }, auth);

export const getGatewaySettlementDetail = (auth: TenantAuthOptions, id: string) =>
  tenantRequest<GatewaySettlementDetailDto>(`/finance/reconciliation/settlements/${id}`, { method: "GET" }, auth);

export const createGatewaySettlement = (
  auth: TenantAuthOptions,
  body: components["schemas"]["CreateGatewaySettlementRequest"],
) =>
  tenantRequest<{ id: string }>(
    "/finance/reconciliation/settlements",
    { method: "POST", body: JSON.stringify(body) },
    auth,
  );
