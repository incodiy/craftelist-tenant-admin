import { tenantRequest, type ApiEnvelope } from "./api-client";
import type { components } from "../types/api";

export type CashLedgerEntryDto = components["schemas"]["CashLedgerEntryDto"];
export type CreateCashLedgerRequest = components["schemas"]["CreateCashLedgerRequest"];
export type ProfitAndLossDto = components["schemas"]["ProfitAndLossEnvelope"]["data"];

export interface CashLedgerQueryParams {
  page?: number;
  per_page?: number;
  allocation?: "BISNIS" | "PRIBADI";
  direction?: "IN" | "OUT";
  entry_kind?: CreateCashLedgerRequest["entry_kind"];
  outlet_id?: string;
  date_from?: string;
  date_to?: string;
}

export interface PnlQueryParams {
  date_from: string;
  date_to: string;
  outlet_id?: string;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export async function listCashLedger(
  params: CashLedgerQueryParams = {},
): Promise<ApiEnvelope<CashLedgerEntryDto[]>> {
  const qs = buildQuery({
    page: params.page,
    per_page: params.per_page,
    allocation: params.allocation,
    direction: params.direction,
    entry_kind: params.entry_kind,
    outlet_id: params.outlet_id,
    date_from: params.date_from,
    date_to: params.date_to,
  });
  return tenantRequest<CashLedgerEntryDto[]>(`/finance/cash-ledger${qs}`);
}

export async function createCashLedgerEntry(
  body: CreateCashLedgerRequest,
  idempotencyKey?: string,
): Promise<ApiEnvelope<CashLedgerEntryDto>> {
  const key = idempotencyKey ?? `cash-${crypto.randomUUID()}`;
  return tenantRequest<CashLedgerEntryDto>("/finance/cash-ledger", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify(body),
  });
}

export async function getProfitAndLoss(
  params: PnlQueryParams,
): Promise<ApiEnvelope<ProfitAndLossDto>> {
  const qs = buildQuery({
    date_from: params.date_from,
    date_to: params.date_to,
    outlet_id: params.outlet_id,
  });
  return tenantRequest<ProfitAndLossDto>(`/finance/pnl${qs}`);
}
