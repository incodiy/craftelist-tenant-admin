import { tenantRequest } from "./api-client";

export interface UserTenantMembership {
  tenant_id: string;
  tenant_slug: string;
  business_name: string;
  role: string;
}

export interface AuthMePayload {
  user_id: string;
  email: string;
  is_superadmin: boolean;
  memberships: UserTenantMembership[];
}

export type LoginResolution =
  | {
      kind: "single";
      accessToken: string;
      refreshToken?: string;
      userEmail: string;
      tenantId: string;
    }
  | {
      kind: "multiple";
      accessToken: string;
      refreshToken?: string;
      userEmail: string;
      memberships: UserTenantMembership[];
    }
  | { kind: "none"; message: string };

interface LoginTokens {
  access_token: string;
  refresh_token?: string;
}

export async function loginAndResolveTenant(
  email: string,
  password: string,
): Promise<LoginResolution> {
  const loginRes = await tenantRequest<LoginTokens>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const accessToken = loginRes.data.access_token;
  const refreshToken = loginRes.data.refresh_token;
  const meRes = await tenantRequest<AuthMePayload>(
    "/auth/me",
    { method: "GET" },
    { token: accessToken, tenantId: null },
  );
  const memberships = meRes.data.memberships ?? [];
  if (memberships.length === 1) {
    return {
      kind: "single",
      accessToken,
      ...(refreshToken ? { refreshToken } : {}),
      userEmail: meRes.data.email,
      tenantId: memberships[0].tenant_id,
    };
  }
  if (memberships.length > 1) {
    return {
      kind: "multiple",
      accessToken,
      ...(refreshToken ? { refreshToken } : {}),
      userEmail: meRes.data.email,
      memberships,
    };
  }
  return {
    kind: "none",
    message:
      "Akun ini belum terhubung ke toko/tenant mana pun. Silakan daftar bakery baru atau gunakan Portal Superadmin.",
  };
}
