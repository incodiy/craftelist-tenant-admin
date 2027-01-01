"use client";

import { useQuery } from "@tanstack/react-query";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getMyRbacPermissions } from "@/lib/promotions-api";

export interface CatalogPermissionsState {
  isLoading: boolean;
  isError: boolean;
  canViewCosts: boolean;
  canManageCatalog: boolean;
  role: string | null;
  refetch: () => void;
}

/**
 * Fetches dynamic tenant RBAC permissions (`catalog.view_costs`, `catalog.manage`)
 * from `/api/v1/settings/rbac/me` (shares TanStack Query cache with Promotions).
 */
export function useCatalogPermissions(auth: TenantAuthOptions): CatalogPermissionsState {
  const query = useQuery({
    queryKey: ["rbac-me", auth.tenantId],
    queryFn: () => getMyRbacPermissions(auth),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 30_000,
  });

  const data = query.data?.data;
  const role = data?.role ?? null;
  return {
    isLoading: query.isLoading,
    isError: query.isError,
    canViewCosts: Boolean(data?.can_view_catalog_costs),
    canManageCatalog: Boolean(data?.can_manage_catalog),
    role,
    refetch: () => {
      void query.refetch();
    },
  };
}
