import { create } from "zustand";

const STORAGE_KEY = "craftelist_tenant_session";
const SESSION_CHANNEL_NAME = "craftelist:tenant:session";
const SESSION_SYNC_TIMEOUT_MS = 120;

export interface PersistedTenantSession {
  accessToken: string | null;
  refreshToken: string | null;
  userEmail: string | null;
  activeTenantId: string | null;
  activeOutletId: string | null;
  activeRole: string | null;
}

type SessionSyncMessage =
  | { type: "REQUEST_SESSION" }
  | { type: "SESSION_STATE"; payload: PersistedTenantSession }
  | { type: "TOKENS_UPDATED"; payload: { accessToken: string; refreshToken: string | null } }
  | { type: "OUTLET_UPDATED"; payload: { activeOutletId: string | null } }
  | { type: "LOGOUT" };

export interface TenantContextState extends PersistedTenantSession {
  /** True once local storage (and brief cross-tab handshake, if empty) has settled. */
  sessionReady: boolean;
  setSession: (payload: {
    accessToken: string;
    refreshToken?: string | null;
    userEmail: string;
    tenantId: string;
    role?: string | null;
  }) => void;
  updateTokens: (payload: { accessToken: string; refreshToken?: string | null }) => void;
  switchTenant: (tenantId: string, onResetCache?: () => void) => void;
  setActiveOutlet: (outletId: string | null, options?: { broadcast?: boolean }) => void;
  setActiveRole: (role: string | null) => void;
  hydrate: () => void;
  reset: (onResetCache?: () => void, options?: { broadcast?: boolean }) => void;
}

const EMPTY_SESSION: PersistedTenantSession = {
  accessToken: null,
  refreshToken: null,
  userEmail: null,
  activeTenantId: null,
  activeOutletId: null,
  activeRole: null,
};

let sessionChannel: BroadcastChannel | null = null;
let channelBound = false;
let syncTimer: ReturnType<typeof setTimeout> | null = null;

function clearSyncTimer() {
  if (syncTimer !== null) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
}

function persistSession(next: PersistedTenantSession) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

function pickPersisted(state: TenantContextState): PersistedTenantSession {
  return {
    accessToken: state.accessToken,
    refreshToken: state.refreshToken,
    userEmail: state.userEmail,
    activeTenantId: state.activeTenantId,
    activeOutletId: state.activeOutletId,
    activeRole: state.activeRole,
  };
}

function postSessionMessage(msg: SessionSyncMessage) {
  const ch = ensureSessionChannel();
  if (!ch) return;
  try {
    ch.postMessage(msg);
  } catch {
    // Ignore BroadcastChannel errors (e.g. closed channel).
  }
}

function ensureSessionChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!sessionChannel) {
    try {
      sessionChannel = new BroadcastChannel(SESSION_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  if (!channelBound) {
    channelBound = true;
    sessionChannel.onmessage = (event: MessageEvent<SessionSyncMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;
      const cur = useTenantContextStore.getState();

      if (msg.type === "REQUEST_SESSION") {
        if (cur.accessToken && cur.activeTenantId) {
          postSessionMessage({ type: "SESSION_STATE", payload: pickPersisted(cur) });
        }
        return;
      }

      if (msg.type === "SESSION_STATE") {
        const incoming = msg.payload;
        if (!incoming?.accessToken || !incoming?.activeTenantId) return;
        // Do not overwrite an already-authenticated tab.
        if (cur.accessToken && cur.activeTenantId) return;
        clearSyncTimer();
        const next: PersistedTenantSession = {
          accessToken: incoming.accessToken,
          refreshToken: incoming.refreshToken ?? null,
          userEmail: incoming.userEmail ?? null,
          activeTenantId: incoming.activeTenantId,
          activeOutletId: incoming.activeOutletId ?? null,
          activeRole: incoming.activeRole ?? null,
        };
        persistSession(next);
        useTenantContextStore.setState({ ...next, sessionReady: true });
        return;
      }

      if (msg.type === "TOKENS_UPDATED") {
        if (!cur.accessToken || !msg.payload?.accessToken) return;
        const next: PersistedTenantSession = {
          ...pickPersisted(cur),
          accessToken: msg.payload.accessToken,
          refreshToken:
            msg.payload.refreshToken !== undefined
              ? msg.payload.refreshToken
              : cur.refreshToken,
        };
        persistSession(next);
        useTenantContextStore.setState({
          accessToken: next.accessToken,
          refreshToken: next.refreshToken,
        });
        return;
      }

      if (msg.type === "OUTLET_UPDATED") {
        if (!cur.accessToken || !cur.activeTenantId) return;
        const incomingOutlet = msg.payload?.activeOutletId ?? null;
        if (cur.activeOutletId === incomingOutlet) return;
        const next: PersistedTenantSession = { ...pickPersisted(cur), activeOutletId: incomingOutlet };
        persistSession(next);
        useTenantContextStore.setState({ activeOutletId: incomingOutlet });
        return;
      }

      if (msg.type === "LOGOUT") {
        clearSyncTimer();
        useTenantContextStore.getState().reset(undefined, { broadcast: false });
      }
    };
  }
  return sessionChannel;
}

/** Closes and resets the singleton channel (used by unit tests). */
export function resetSessionSyncChannelForTests() {
  clearSyncTimer();
  if (sessionChannel) {
    try {
      sessionChannel.close();
    } catch {
      // ignore
    }
  }
  sessionChannel = null;
  channelBound = false;
}

export const useTenantContextStore = create<TenantContextState>((set, get) => ({
  ...EMPTY_SESSION,
  sessionReady: false,
  setSession: ({ accessToken, refreshToken = null, userEmail, tenantId, role = null }) => {
    clearSyncTimer();
    const next: PersistedTenantSession = {
      accessToken,
      refreshToken,
      userEmail,
      activeTenantId: tenantId,
      activeOutletId: null,
      activeRole: role,
    };
    persistSession(next);
    set({ ...next, sessionReady: true });
    // Keep any already-open logged-out sibling tabs in sync without using localStorage for tokens.
    postSessionMessage({ type: "SESSION_STATE", payload: next });
  },
  updateTokens: ({ accessToken, refreshToken }) => {
    const cur = get();
    const next: PersistedTenantSession = {
      ...pickPersisted(cur),
      accessToken,
      refreshToken: refreshToken !== undefined ? refreshToken : cur.refreshToken,
    };
    persistSession(next);
    set({ accessToken: next.accessToken, refreshToken: next.refreshToken });
    postSessionMessage({
      type: "TOKENS_UPDATED",
      payload: { accessToken: next.accessToken ?? "", refreshToken: next.refreshToken },
    });
  },
  switchTenant: (tenantId, onResetCache) => {
    const next: PersistedTenantSession = {
      ...pickPersisted(get()),
      activeTenantId: tenantId,
      activeOutletId: null,
      activeRole: null,
    };
    persistSession(next);
    set(next);
    onResetCache?.();
  },
  setActiveOutlet: (outletId, options) => {
    const next: PersistedTenantSession = { ...pickPersisted(get()), activeOutletId: outletId };
    persistSession(next);
    set({ activeOutletId: outletId });
    if (options?.broadcast !== false) {
      postSessionMessage({ type: "OUTLET_UPDATED", payload: { activeOutletId: outletId } });
    }
  },
  setActiveRole: (role) => {
    const next: PersistedTenantSession = { ...pickPersisted(get()), activeRole: role };
    persistSession(next);
    set({ activeRole: role });
  },
  hydrate: () => {
    if (typeof window === "undefined") return;
    const ch = ensureSessionChannel();
    const cur = get();
    if (cur.accessToken && cur.activeTenantId) {
      if (!cur.sessionReady) set({ sessionReady: true });
      return;
    }
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedTenantSession>;
        if (parsed.accessToken && parsed.activeTenantId) {
          clearSyncTimer();
          set({
            accessToken: parsed.accessToken,
            refreshToken: parsed.refreshToken ?? null,
            userEmail: parsed.userEmail ?? null,
            activeTenantId: parsed.activeTenantId,
            activeOutletId: parsed.activeOutletId ?? null,
            activeRole: parsed.activeRole ?? null,
            sessionReady: true,
          });
          return;
        }
      }
    } catch {
      // Ignore invalid JSON.
    }
    if (!ch) {
      set({ sessionReady: true });
      return;
    }
    if (syncTimer !== null || get().sessionReady) return;
    postSessionMessage({ type: "REQUEST_SESSION" });
    syncTimer = setTimeout(() => {
      syncTimer = null;
      if (!get().sessionReady) set({ sessionReady: true });
    }, SESSION_SYNC_TIMEOUT_MS);
  },
  reset: (onResetCache, options) => {
    clearSyncTimer();
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore errors.
      }
    }
    set({ ...EMPTY_SESSION, sessionReady: true });
    onResetCache?.();
    if (options?.broadcast !== false) {
      postSessionMessage({ type: "LOGOUT" });
    }
  },
}));
