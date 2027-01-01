"use client";

import { useQuery } from "@tanstack/react-query";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getMyRbacPermissions } from "@/lib/promotions-api";

export interface ProductionPermissionsState {
  isLoading: boolean;
  isError: boolean;
  role: string | null;
  canViewCosts: boolean;
  canManageProduction: boolean;
  assignedOutletIds: string[];
  refetch: () => void;
}

/**
 * Dynamic tenant RBAC permissions for `/production` (`Enh-25`),
 * sharing the `["rbac-me", tenantId]` TanStack cache with Catalog, Inventory & Promotions.
 */
export function useProductionPermissions(auth: TenantAuthOptions): ProductionPermissionsState {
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
    canViewCosts: isOwner || Boolean(d?.can_view_production_costs),
    canManageProduction: isOwner || Boolean(d?.can_manage_production),
    assignedOutletIds: d?.assigned_outlet_ids ?? [],
    refetch: () => {
      void query.refetch();
    },
  };
}
