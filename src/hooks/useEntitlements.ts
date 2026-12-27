"use client";

import { useQuery } from "@tanstack/react-query";
import {
  fetchTenantEntitlements,
  getModuleEntitlement,
  hasModuleTier,
  isModuleArchivedReadOnly,
  isModuleVisible,
  type ModuleTier,
} from "@/lib/entitlements-api";
import { useTenantContextStore } from "@/stores/tenant-context";

/**
 * Fetches server-authoritative module entitlements (`active_tier`, `archived_tiers`, `config`)
 * for the active tenant (`ADR-022`). Never derives access from hardcoded plan names.
 */
export function useEntitlements() {
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);

  const query = useQuery({
    queryKey: ["tenant", "entitlements", activeTenantId],
    queryFn: () =>
      fetchTenantEntitlements({
        token: accessToken,
        tenantId: activeTenantId,
      }),
    enabled: Boolean(accessToken && activeTenantId),
    staleTime: 60_000,
  });

  const entitlements = query.data;

  return {
    entitlements,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    getModule: (code: string) => getModuleEntitlement(entitlements, code),
    isVisible: (code: string) => isModuleVisible(entitlements, code),
    hasTier: (code: string, tier: ModuleTier) => hasModuleTier(entitlements, code, tier),
    isArchivedReadOnly: (code: string, tier: ModuleTier = "LITE") =>
      isModuleArchivedReadOnly(entitlements, code, tier),
  };
}
