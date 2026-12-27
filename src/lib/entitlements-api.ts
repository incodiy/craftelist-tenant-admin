import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type ModuleTier = "OFF" | "LITE" | "FULL";

export interface ResolvedTenantEntitlement {
  module_code: string;
  module_name: string;
  description: string;
  allowed_tiers: ModuleTier[];
  plan_tier: ModuleTier;
  active_tier: ModuleTier;
  archived_tiers: Array<"LITE" | "FULL">;
  config: Record<string, unknown>;
  override_active: boolean;
  override_reason: string | null;
  override_expires_at: string | null;
}

const TIER_RANK: Record<ModuleTier, number> = {
  OFF: 0,
  LITE: 1,
  FULL: 2,
};

export function tierRank(tier: ModuleTier | string | null | undefined): number {
  if (tier === "FULL") return TIER_RANK.FULL;
  if (tier === "LITE") return TIER_RANK.LITE;
  return TIER_RANK.OFF;
}

export async function fetchTenantEntitlements(
  auth: TenantAuthOptions,
): Promise<ResolvedTenantEntitlement[]> {
  const res = await tenantRequest<ResolvedTenantEntitlement[]>(
    "/tenant/entitlements",
    { method: "GET" },
    auth,
  );
  return res.data ?? [];
}

export function getModuleEntitlement(
  entitlements: readonly ResolvedTenantEntitlement[] | undefined,
  moduleCode: string,
): ResolvedTenantEntitlement | undefined {
  return entitlements?.find((e) => e.module_code === moduleCode);
}

export function isModuleVisible(
  entitlements: readonly ResolvedTenantEntitlement[] | undefined,
  moduleCode: string,
): boolean {
  const ent = getModuleEntitlement(entitlements, moduleCode);
  if (!ent) return false;
  return ent.active_tier !== "OFF" || ent.archived_tiers.length > 0;
}

export function hasModuleTier(
  entitlements: readonly ResolvedTenantEntitlement[] | undefined,
  moduleCode: string,
  requiredTier: ModuleTier,
): boolean {
  const ent = getModuleEntitlement(entitlements, moduleCode);
  if (!ent) return false;
  return tierRank(ent.active_tier) >= tierRank(requiredTier);
}

export function isModuleArchivedReadOnly(
  entitlements: readonly ResolvedTenantEntitlement[] | undefined,
  moduleCode: string,
  requiredTier: ModuleTier = "LITE",
): boolean {
  const ent = getModuleEntitlement(entitlements, moduleCode);
  if (!ent) return false;
  if (tierRank(ent.active_tier) >= tierRank(requiredTier)) return false;
  return ent.archived_tiers.some((t) => tierRank(t) >= tierRank(requiredTier));
}

export function canRoleAccess(
  role: string | null | undefined,
  allowedRoles?: readonly string[],
): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  if (!role) return false;
  return allowedRoles.includes(role);
}
