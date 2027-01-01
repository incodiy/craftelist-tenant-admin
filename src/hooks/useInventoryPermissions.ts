"use client";

import { useQuery } from "@tanstack/react-query";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getMyRbacPermissions } from "@/lib/promotions-api";

export interface InventoryPermissionsState {
  isLoading: boolean;
  isError: boolean;
  role: string | null;
  canViewCosts: boolean;
  canManagePurchases: boolean;
  canManageOpname: boolean;
  canPostOpname: boolean;
  canManageTransfer: boolean;
  canManagePayables: boolean;
  assignedOutletIds: string[];
  refetch: () => void;
}

/**
 * Dynamic tenant RBAC permissions for `/inventory` modules (`Enh-24`),
 * sharing the `["rbac-me", tenantId]` TanStack Query cache with Catalog & Promotions.
 */
export function useInventoryPermissions(auth: TenantAuthOptions): InventoryPermissionsState {
  const query = useQuery({
    queryKey: ["rbac-me", auth.tenantId],
    queryFn: () => getMyRbacPermissions(auth),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 30_000,
  });

  const d = query.data?.data;
  const role = d?.role ?? null;
  const isOwner = role === "OWNER";
  const canManagePayables =
    isOwner || role === "ADMIN_OUTLET" || role === "FINANCE_ADMIN";

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    role,
    canViewCosts: isOwner || Boolean(d?.can_view_inventory_costs),
    canManagePurchases: isOwner || Boolean(d?.can_manage_purchases),
    canManageOpname: isOwner || Boolean(d?.can_manage_opname),
    canPostOpname: isOwner || Boolean(d?.can_post_opname),
    canManageTransfer: isOwner || Boolean(d?.can_manage_transfer),
    canManagePayables,
    assignedOutletIds: d?.assigned_outlet_ids ?? [],
    refetch: () => {
      void query.refetch();
    },
  };
}
