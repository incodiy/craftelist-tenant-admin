"use client";

import { useQuery } from "@tanstack/react-query";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getMyRbacPermissions } from "@/lib/promotions-api";

export interface CapexPermissionsState {
  isLoading: boolean;
  isError: boolean;
  role: string | null;
  isOwner: boolean;
  canViewCapex: boolean;
  canManageCapex: boolean;
  canDisposeCapex: boolean;
  canRunDepreciation: boolean;
  assignedOutletIds: string[];
  refetch: () => void;
}

/**
 * Dynamic tenant RBAC permissions for CapEx & ROI (`Enh-28`),
 * sharing the `["rbac-me", tenantId]` query cache.
 */
export function useCapexPermissions(auth: TenantAuthOptions): CapexPermissionsState {
  const query = useQuery({
    queryKey: ["rbac-me", auth.tenantId],
    queryFn: () => getMyRbacPermissions(auth),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 30_000,
  });

  const d = query.data?.data as (Record<string, unknown> & { role?: string; assigned_outlet_ids?: string[] }) | undefined;
  const role = d?.role ?? null;
  const isOwner = role === "OWNER";
  const isFinance = role === "FINANCE_ADMIN";

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    role,
    isOwner,
    canViewCapex: isOwner || Boolean(d?.can_view_capex),
    canManageCapex: isOwner || Boolean(d?.can_manage_capex),
    canDisposeCapex: isOwner || Boolean(d?.can_dispose_capex),
    canRunDepreciation: isOwner || isFinance,
    assignedOutletIds: d?.assigned_outlet_ids ?? [],
    refetch: () => {
      void query.refetch();
    },
  };
}
