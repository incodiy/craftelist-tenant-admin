"use client";

import { useQuery } from "@tanstack/react-query";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getMyRbacPermissions } from "@/lib/promotions-api";

export interface FinancePermissionsState {
  isLoading: boolean;
  isError: boolean;
  role: string | null;
  isOwner: boolean;
  canViewLedger: boolean;
  canManageLedger: boolean;
  canReverseLedger: boolean;
  assignedOutletIds: string[];
  refetch: () => void;
}

/**
 * Dynamic tenant RBAC permissions for Buku Kas (`Enh-26`),
 * reusing the shared `["rbac-me", tenantId]` cache. `PRIBADI` & `/pnl` stay `OWNER`-locked.
 */
export function useFinancePermissions(auth: TenantAuthOptions): FinancePermissionsState {
  const query = useQuery({
    queryKey: ["rbac-me", auth.tenantId],
    queryFn: () => getMyRbacPermissions(auth),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 30_000,
  });

  const d = query.data?.data;
  const role = d?.role ?? null;
  const isOwner = role === "OWNER";

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    role,
    isOwner,
    canViewLedger: isOwner || Boolean(d?.can_view_ledger),
    canManageLedger: isOwner || Boolean(d?.can_manage_ledger),
    canReverseLedger: isOwner || Boolean(d?.can_reverse_ledger),
    assignedOutletIds: d?.assigned_outlet_ids ?? [],
    refetch: () => {
      void query.refetch();
    },
  };
}
