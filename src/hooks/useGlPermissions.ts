"use client";

import { useQuery } from "@tanstack/react-query";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getMyRbacPermissions } from "@/lib/promotions-api";

export interface GlPermissionsState {
  isLoading: boolean;
  isError: boolean;
  role: string | null;
  isOwner: boolean;
  canViewGl: boolean;
  canManageGl: boolean;
  canClosePeriod: boolean;
  assignedOutletIds: string[];
  refetch: () => void;
}

/**
 * Dynamic tenant RBAC permissions for Akuntansi Double-Entry GL (`Enh-29`),
 * sharing the `["rbac-me", tenantId]` query cache.
 */
export function useGlPermissions(auth: TenantAuthOptions): GlPermissionsState {
  const query = useQuery({
    queryKey: ["rbac-me", auth.tenantId],
    queryFn: () => getMyRbacPermissions(auth),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 30_000,
  });

  const d = query.data?.data as
    | (Record<string, unknown> & { role?: string; assigned_outlet_ids?: string[] })
    | undefined;
  const role = d?.role ?? null;
  const isOwner = role === "OWNER";

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    role,
    isOwner,
    canViewGl: isOwner || Boolean(d?.can_view_gl),
    canManageGl: isOwner || Boolean(d?.can_manage_gl),
    canClosePeriod: isOwner || Boolean(d?.can_close_period),
    assignedOutletIds: d?.assigned_outlet_ids ?? [],
    refetch: () => {
      void query.refetch();
    },
  };
}
