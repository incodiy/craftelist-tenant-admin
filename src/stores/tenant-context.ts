import { create } from "zustand";

const STORAGE_KEY = "craftelist_tenant_session";

export interface TenantContextState {
  accessToken: string | null;
  userEmail: string | null;
  activeTenantId: string | null;
  activeOutletId: string | null;
  setSession: (payload: {
    accessToken: string;
    userEmail: string;
    tenantId: string;
  }) => void;
  switchTenant: (tenantId: string, onResetCache?: () => void) => void;
  setActiveOutlet: (outletId: string | null) => void;
  hydrate: () => void;
  reset: (onResetCache?: () => void) => void;
}

function persistSession(next: {
  accessToken: string | null;
  userEmail: string | null;
  activeTenantId: string | null;
  activeOutletId: string | null;
}) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export const useTenantContextStore = create<TenantContextState>((set, get) => ({
  accessToken: null,
  userEmail: null,
  activeTenantId: null,
  activeOutletId: null,
  setSession: ({ accessToken, userEmail, tenantId }) => {
    const next = {
      accessToken,
      userEmail,
      activeTenantId: tenantId,
      activeOutletId: null,
    };
    persistSession(next);
    set(next);
  },
  switchTenant: (tenantId, onResetCache) => {
    const next = {
      accessToken: get().accessToken,
      userEmail: get().userEmail,
      activeTenantId: tenantId,
      activeOutletId: null,
    };
    persistSession(next);
    set(next);
    onResetCache?.();
  },
  setActiveOutlet: (outletId) => {
    const next = {
      accessToken: get().accessToken,
      userEmail: get().userEmail,
      activeTenantId: get().activeTenantId,
      activeOutletId: outletId,
    };
    persistSession(next);
    set({ activeOutletId: outletId });
  },
  hydrate: () => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<TenantContextState>;
      set({
        accessToken: parsed.accessToken ?? null,
        userEmail: parsed.userEmail ?? null,
        activeTenantId: parsed.activeTenantId ?? null,
        activeOutletId: parsed.activeOutletId ?? null,
      });
    } catch {
      // Ignore invalid JSON.
    }
  },
  reset: (onResetCache) => {
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore errors.
      }
    }
    set({
      accessToken: null,
      userEmail: null,
      activeTenantId: null,
      activeOutletId: null,
    });
    onResetCache?.();
  },
}));
