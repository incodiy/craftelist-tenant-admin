import createClient from "openapi-fetch";
import type { paths } from "../types/api";
import { readApiBaseUrl } from "./env";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
  meta?: {
    current_page: number;
    per_page: number;
    total: number;
  };
}

export interface TenantAuthOptions {
  token?: string | null;
  tenantId?: string | null;
}

export function buildTenantHeaders(
  tenantId: string | null,
  token?: string | null,
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (tenantId) headers["X-Tenant-Id"] = tenantId;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function createTenantApiClient(tenantId: string | null, baseUrl?: string) {
  return createClient<paths>({
    baseUrl: baseUrl ?? readApiBaseUrl(),
    credentials: "include",
    headers: buildTenantHeaders(tenantId),
  });
}

export async function tenantRequest<T>(
  path: string,
  init: RequestInit = {},
  auth: TenantAuthOptions = {},
  baseUrl?: string,
): Promise<ApiEnvelope<T>> {
  const url = `${(baseUrl ?? readApiBaseUrl()).replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...buildTenantHeaders(auth.tenantId ?? null, auth.token ?? null),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const body = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !body?.success) {
    throw new Error(body?.message || `Permintaan gagal (HTTP ${res.status})`);
  }
  return body;
}
