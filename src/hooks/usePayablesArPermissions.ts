"use client";

import { useQuery } from "@tanstack/react-query";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getMyRbacPermissions } from "@/lib/promotions-api";

export interface PayablesArPermissionsState {
  isLoading: boolean;
  isError: boolean;
  role: string | null;
  isOwner: boolean;
  canViewPayables: boolean;
  canManagePayables: boolean;
  canViewReceivables: boolean;
  canManageReceivables: boolean;
  canReverse: boolean;
  canViewKasbon: boolean;
  assignedOutletIds: string[];
  refetch: () => void;
}

/**
 * Dynamic tenant RBAC permissions for Utang & Piutang (`Enh-27`),
 * sharing the `["rbac-me", tenantId]` query cache with Promotions & Cash Ledger.
 */
export function usePayablesArPermissions(auth: TenantAuthOptions): PayablesArPermissionsState {
  const query = useQuery({
    queryKey: ["rbac-me", auth.tenantId],
    queryFn: () => getMyRbacPermissions(auth),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 30_000,
  });

  const d = query.data?.data;
  const role = d?.role ?? null;
  const isOwner = role === "OWNER";
  const isFinance = role === "FINANCE_ADMIN";

  return {
    isLoading: query.isLoading,
    isError: query.isError,
    role,
    isOwner,
    canViewPayables: isOwner || Boolean(d?.can_view_payables),
    canManagePayables: isOwner || Boolean(d?.can_manage_payables),
    canViewReceivables: isOwner || Boolean(d?.can_view_receivables),
    canManageReceivables: isOwner || Boolean(d?.can_manage_receivables),
    canReverse: isOwner || Boolean(d?.can_reverse_ledger),
    canViewKasbon: isOwner || isFinance,
    assignedOutletIds: d?.assigned_outlet_ids ?? [],
    refetch: () => {
      void query.refetch();
    },
  };
}
