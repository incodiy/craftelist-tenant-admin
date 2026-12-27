"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { listOutlets, type OutletDto } from "@/lib/outlets-api";
import { useTenantContextStore } from "@/stores/tenant-context";

export interface UseActiveOutletResult {
  outlets: OutletDto[];
  /** Globally selected outlet UUID, or `null` when viewing all outlets aggregated. */
  activeOutletId: string | null;
  /** Convenience string (`""` when all outlets) for API helpers accepting `outletId?: string`. */
  outletIdParam: string | undefined;
  activeOutlet: OutletDto | null;
  isAllOutlets: boolean;
  setActiveOutlet: (outletId: string | null) => void;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  refetch: () => void;
}

/**
 * Single source of truth for the tenant-wide active outlet filter (`activeOutletId` in
 * `useTenantContextStore`). Backed by one cached `/outlets?per_page=100` query per tenant.
 * Per-tab via `sessionStorage` so users can inspect two different branches side-by-side.
 */
export function useActiveOutlet(): UseActiveOutletResult {
  const accessToken = useTenantContextStore((s) => s.accessToken);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeOutletId = useTenantContextStore((s) => s.activeOutletId);
  const setActiveOutlet = useTenantContextStore((s) => s.setActiveOutlet);

  const query = useQuery({
    queryKey: ["tenant", "outlets-global", activeTenantId],
    queryFn: () =>
      listOutlets({ token: accessToken, tenantId: activeTenantId }, { page: 1, per_page: 100 }),
    enabled: Boolean(accessToken && activeTenantId),
    staleTime: 5 * 60_000,
  });

  const outlets = useMemo(() => query.data?.data ?? [], [query.data]);

  // Reset stale outlet ID safely if the outlet was deleted or does not belong to this tenant.
  useEffect(() => {
    if (!query.isSuccess || !activeOutletId) return;
    if (!outlets.some((o) => o.id === activeOutletId)) {
      setActiveOutlet(null);
    }
  }, [query.isSuccess, activeOutletId, outlets, setActiveOutlet]);

  const activeOutlet = useMemo(
    () => (activeOutletId ? outlets.find((o) => o.id === activeOutletId) ?? null : null),
    [activeOutletId, outlets],
  );

  return {
    outlets,
    activeOutletId,
    outletIdParam: activeOutletId ?? undefined,
    activeOutlet,
    isAllOutlets: !activeOutletId,
    setActiveOutlet,
    isLoading: query.isLoading,
    isError: query.isError,
    errorMessage: query.error instanceof Error ? query.error.message : null,
    refetch: () => void query.refetch(),
  };
}
