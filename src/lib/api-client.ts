import createClient from "openapi-fetch";
import { useTenantContextStore } from "../stores/tenant-context";
import type { paths } from "../types/api";
import { readApiBaseUrl } from "./env";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
  errors?: Record<string, string[]>;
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

export class TenantApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "TenantApiError";
    this.status = status;
  }
}

const SKIP_REFRESH_PATHS = new Set(["/auth/login", "/auth/register", "/auth/refresh"]);
let inflightRefresh: Promise<string | null> | null = null;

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

async function refreshAccessToken(resolvedBase: string): Promise<string | null> {
  if (inflightRefresh) return inflightRefresh;
  inflightRefresh = (async () => {
    const store = useTenantContextStore.getState();
    if (!store.refreshToken) return null;
    try {
      const res = await fetch(`${resolvedBase}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: store.refreshToken }),
      });
      const body = (await res.json().catch(() => null)) as ApiEnvelope<{
        access_token: string;
        refresh_token?: string;
      }> | null;
      if (!res.ok || !body?.success || !body.data?.access_token) {
        return null;
      }
      store.updateTokens({
        accessToken: body.data.access_token,
        refreshToken: body.data.refresh_token ?? store.refreshToken,
      });
      return body.data.access_token;
    } catch {
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();
  return inflightRefresh;
}

function redirectToLoginOnExpiry() {
  useTenantContextStore.getState().reset();
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}

export async function tenantRequest<T>(
  path: string,
  init: RequestInit = {},
  auth: TenantAuthOptions = {},
  baseUrl?: string,
): Promise<ApiEnvelope<T>> {
  const normPath = path.startsWith("/") ? path : `/${path}`;
  const resolvedBase = (baseUrl ?? readApiBaseUrl()).replace(/\/$/, "");
  const url = `${resolvedBase}${normPath}`;

  const isPublicAuth = SKIP_REFRESH_PATHS.has(normPath);
  const store = useTenantContextStore.getState();
  const resolvedTenantId =
    auth.tenantId !== undefined ? auth.tenantId : isPublicAuth ? null : store.activeTenantId;
  const resolvedToken =
    auth.token !== undefined ? auth.token : isPublicAuth ? null : store.accessToken;

  const exec = (token: string | null) =>
    fetch(url, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...buildTenantHeaders(resolvedTenantId ?? null, token),
        ...(init.headers as Record<string, string> | undefined),
      },
    });

  let res = await exec(resolvedToken ?? null);
  if (res.status === 401 && !isPublicAuth) {
    const renewed = await refreshAccessToken(resolvedBase);
    if (renewed) {
      res = await exec(renewed);
    } else {
      redirectToLoginOnExpiry();
    }
  }

  const body = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !body?.success) {
    const firstDetail = body?.errors
      ? Object.values(body.errors).flat().find((msg) => Boolean(msg && msg.trim()))
      : undefined;
    const baseMsg = body?.message || `Permintaan gagal (HTTP ${res.status})`;
    throw new TenantApiError(firstDetail ? `${baseMsg}: ${firstDetail}` : baseMsg, res.status);
  }
  return body;
}
