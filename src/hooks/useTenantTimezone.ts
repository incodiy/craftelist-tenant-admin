"use client";

import { useQuery } from "@tanstack/react-query";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { getLocalMonthStartIso, getLocalTodayIso } from "@/lib/date-utils";

/**
 * Reuses the app-wide `["tenant", "profile", tenantId]` TanStack cache to derive
 * today's ISO date and month start in the tenant's real DB timezone (`INV-08`).
 */
export function useTenantTimezone(auth: TenantAuthOptions) {
  const profileQ = useQuery({
    queryKey: ["tenant", "profile", auth.tenantId],
    queryFn: () =>
      tenantRequest<{ business_name: string; timezone?: string }>(
        "/tenant/profile",
        { method: "GET" },
        auth,
      ),
    enabled: Boolean(auth.token && auth.tenantId),
    staleTime: 5 * 60_000,
  });

  const timeZone = profileQ.data?.data?.timezone || "Asia/Jakarta";
  return {
    timeZone,
    todayIso: getLocalTodayIso(timeZone),
    monthStartIso: getLocalMonthStartIso(timeZone),
    isLoading: profileQ.isLoading,
  };
}
