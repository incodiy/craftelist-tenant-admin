import { create } from "zustand";

interface OutletScopeLockState {
  lockCount: number;
  acquire: () => () => void;
}

/**
 * Reference-counted lock activated by `<TenantScopeBadge />` on tenant-wide pages/tabs
 * (recipes, catalog, HPP simulator, global masters). Keeps the header outlet switcher
 * disabled while mounted without clearing the user's saved `activeOutletId`.
 */
export const useOutletScopeLockStore = create<OutletScopeLockState>((set) => ({
  lockCount: 0,
  acquire: () => {
    set((s) => ({ lockCount: s.lockCount + 1 }));
    let released = false;
    return () => {
      if (released) return;
      released = true;
      set((s) => ({ lockCount: Math.max(0, s.lockCount - 1) }));
    };
  },
}));
