import type { components } from "@/types/api";
import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type SelectionMode = "SINGLE" | "MULTI";
export type DeductionTrigger = "ON_PRODUCTION" | "ON_SALE_FULFILLMENT";

export type OpenApiModifierGroup = components["schemas"]["ModifierGroupDto"];
export type OpenApiModifier = components["schemas"]["ModifierDto"];
export type ModifierSummaryDto = components["schemas"]["ModifierSummaryDto"];

export interface ModifierGroupDto {
  id: string;
  name: string;
  selection_mode: SelectionMode;
  min_select: number;
  max_select: number;
  is_required: boolean;
}

export interface UpdateModifierGroupPayload {
  name?: string;
  selection_mode?: SelectionMode;
  min_select?: number;
  max_select?: number;
  is_required?: boolean;
}

export interface ModifierDto {
  id: string;
  modifier_group_id: string;
  name: string;
  price_delta: string;
  linked_inventory_item_id?: string | null;
  linked_qty_base?: string | null;
  deduction_trigger?: DeductionTrigger | null;
  linked_item_sku?: string | null;
  linked_item_name?: string | null;
  linked_unit_code?: string | null;
  linked_unit_cost?: string | null;
}

export interface UpsertModifierPayload {
  modifier_group_id: string;
  name: string;
  price_delta: string;
  linked_inventory_item_id?: string | null;
  linked_qty_base?: string | null;
  deduction_trigger?: DeductionTrigger | null;
}

export function listModifierGroupsPage(
  auth: TenantAuthOptions,
  query: { page?: number; perPage?: number; search?: string } = {},
) {
  const qs = new URLSearchParams({
    page: String(Math.max(1, query.page ?? 1)),
    per_page: String(Math.min(100, Math.max(1, query.perPage ?? 20))),
  });
  if (query.search?.trim()) qs.set("search", query.search.trim());
  return tenantRequest<ModifierGroupDto[]>(`/modifiers/groups?${qs.toString()}`, { method: "GET" }, auth);
}

export function listModifierGroups(auth: TenantAuthOptions) {
  return listModifierGroupsPage(auth, { page: 1, perPage: 100 });
}

export function getModifierGroup(auth: TenantAuthOptions, groupId: string) {
  return tenantRequest<ModifierGroupDto>(`/modifiers/groups/${groupId}`, { method: "GET" }, auth);
}

export function createModifierGroup(
  auth: TenantAuthOptions,
  payload: Omit<ModifierGroupDto, "id">,
) {
  return tenantRequest<ModifierGroupDto>(
    "/modifiers/groups",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateModifierGroup(
  auth: TenantAuthOptions,
  groupId: string,
  payload: UpdateModifierGroupPayload,
) {
  return tenantRequest<ModifierGroupDto>(
    `/modifiers/groups/${groupId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteModifierGroup(auth: TenantAuthOptions, groupId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/modifiers/groups/${groupId}`,
    { method: "DELETE" },
    auth,
  );
}

export function listModifiersPage(
  auth: TenantAuthOptions,
  query: { page?: number; perPage?: number; groupId?: string; search?: string; stockLinked?: boolean } = {},
) {
  const qs = new URLSearchParams({
    page: String(Math.max(1, query.page ?? 1)),
    per_page: String(Math.min(100, Math.max(1, query.perPage ?? 20))),
  });
  if (query.groupId) qs.set("modifier_group_id", query.groupId);
  if (query.search?.trim()) qs.set("search", query.search.trim());
  if (typeof query.stockLinked === "boolean") qs.set("stock_linked", String(query.stockLinked));
  return tenantRequest<ModifierDto[]>(`/modifiers?${qs.toString()}`, { method: "GET" }, auth);
}

export function listModifiers(auth: TenantAuthOptions, groupId?: string) {
  return listModifiersPage(auth, { page: 1, perPage: 100, groupId });
}

export function getModifier(auth: TenantAuthOptions, modifierId: string) {
  return tenantRequest<ModifierDto>(`/modifiers/${modifierId}`, { method: "GET" }, auth);
}

export function getModifiersSummary(auth: TenantAuthOptions) {
  return tenantRequest<ModifierSummaryDto>("/modifiers/summary", { method: "GET" }, auth);
}

export function createModifier(auth: TenantAuthOptions, payload: UpsertModifierPayload) {
  return tenantRequest<ModifierDto>(
    "/modifiers",
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function updateModifier(
  auth: TenantAuthOptions,
  modifierId: string,
  payload: UpsertModifierPayload,
) {
  return tenantRequest<ModifierDto>(
    `/modifiers/${modifierId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    auth,
  );
}

export function deleteModifier(auth: TenantAuthOptions, modifierId: string) {
  return tenantRequest<{ deleted: boolean }>(
    `/modifiers/${modifierId}`,
    { method: "DELETE" },
    auth,
  );
}
