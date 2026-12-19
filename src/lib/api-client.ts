import createClient from "openapi-fetch";
import type { paths } from "../types/api";
import { readApiBaseUrl } from "./env";

export function buildTenantHeaders(tenantId: string | null): Record<string, string> {
  return tenantId ? { "X-Tenant-Id": tenantId } : {};
}

export function createTenantApiClient(tenantId: string | null, baseUrl?: string) {
  return createClient<paths>({
    baseUrl: baseUrl ?? readApiBaseUrl(),
    credentials: "include",
    headers: buildTenantHeaders(tenantId),
  });
}
