import { create } from "zustand";

export interface TenantContextState {
  activeTenantId: string | null;
  activeOutletId: string | null;
  switchTenant: (tenantId: string, onResetCache?: () => void) => void;
  setActiveOutlet: (outletId: string | null) => void;
  reset: (onResetCache?: () => void) => void;
}

export const useTenantContextStore = create<TenantContextState>((set) => ({
  activeTenantId: null,
  activeOutletId: null,
  switchTenant: (tenantId, onResetCache) => {
    set({ activeTenantId: tenantId, activeOutletId: null });
    onResetCache?.();
  },
  setActiveOutlet: (outletId) => set({ activeOutletId: outletId }),
  reset: (onResetCache) => {
    set({ activeTenantId: null, activeOutletId: null });
    onResetCache?.();
  },
}));
