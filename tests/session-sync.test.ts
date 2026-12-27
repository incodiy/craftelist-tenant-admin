import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  resetSessionSyncChannelForTests,
  useTenantContextStore,
} from "../src/stores/tenant-context";

type Listener = (event: MessageEvent<unknown>) => void;

class FakeBroadcastChannel {
  static channels = new Map<string, Set<FakeBroadcastChannel>>();
  name: string;
  onmessage: Listener | null = null;
  closed = false;

  constructor(name: string) {
    this.name = name;
    let set = FakeBroadcastChannel.channels.get(name);
    if (!set) {
      set = new Set();
      FakeBroadcastChannel.channels.set(name, set);
    }
    set.add(this);
  }

  postMessage(data: unknown) {
    if (this.closed) return;
    const peers = FakeBroadcastChannel.channels.get(this.name);
    if (!peers) return;
    for (const peer of peers) {
      if (peer !== this && !peer.closed && peer.onmessage) {
        peer.onmessage({ data } as MessageEvent<unknown>);
      }
    }
  }

  close() {
    this.closed = true;
    FakeBroadcastChannel.channels.get(this.name)?.delete(this);
  }

  static resetAll() {
    FakeBroadcastChannel.channels.clear();
  }
}

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

describe("cross-tab session sync (BroadcastChannel)", () => {
  const storage = new MemoryStorage();

  beforeEach(() => {
    vi.useFakeTimers();
    storage.clear();
    FakeBroadcastChannel.resetAll();
    vi.stubGlobal("window", { sessionStorage: storage });
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    resetSessionSyncChannelForTests();
    useTenantContextStore.setState({
      accessToken: null,
      refreshToken: null,
      userEmail: null,
      activeTenantId: null,
      activeOutletId: null,
      activeRole: null,
      sessionReady: false,
    });
  });

  afterEach(() => {
    resetSessionSyncChannelForTests();
    FakeBroadcastChannel.resetAll();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("hydrates an empty new tab from an authenticated sibling tab", () => {
    const sibling = new FakeBroadcastChannel("craftelist:tenant:session");
    sibling.onmessage = (ev) => {
      const msg = ev.data as { type?: string };
      if (msg.type === "REQUEST_SESSION") {
        sibling.postMessage({
          type: "SESSION_STATE",
          payload: {
            accessToken: "tok-live",
            refreshToken: "ref-live",
            userEmail: "owner@ovenibu.id",
            activeTenantId: "tnt-ovenibu",
            activeOutletId: "out-1",
            activeRole: "OWNER",
          },
        });
      }
    };

    useTenantContextStore.getState().hydrate();
    const state = useTenantContextStore.getState();
    expect(state.accessToken).toBe("tok-live");
    expect(state.refreshToken).toBe("ref-live");
    expect(state.activeTenantId).toBe("tnt-ovenibu");
    expect(state.activeRole).toBe("OWNER");
    expect(state.sessionReady).toBe(true);
    expect(storage.getItem("craftelist_tenant_session")).toContain("tok-live");
  });

  it("responds to REQUEST_SESSION when authenticated and ignores foreign SESSION_STATE", () => {
    const sibling = new FakeBroadcastChannel("craftelist:tenant:session");
    const received: unknown[] = [];
    sibling.onmessage = (ev) => received.push(ev.data);

    useTenantContextStore.getState().setSession({
      accessToken: "tok-a",
      refreshToken: "ref-a",
      userEmail: "a@ovenibu.id",
      tenantId: "tnt-a",
      role: "OWNER",
    });
    received.length = 0;

    sibling.postMessage({ type: "REQUEST_SESSION" });
    expect(received).toHaveLength(1);
    expect((received[0] as { type: string; payload: { accessToken: string } }).type).toBe(
      "SESSION_STATE",
    );
    expect(
      (received[0] as { type: string; payload: { accessToken: string } }).payload.accessToken,
    ).toBe("tok-a");

    // Must NOT overwrite already-authenticated tab.
    sibling.postMessage({
      type: "SESSION_STATE",
      payload: {
        accessToken: "tok-other",
        refreshToken: "ref-other",
        userEmail: "b@other.id",
        activeTenantId: "tnt-other",
        activeOutletId: null,
        activeRole: "CASHIER",
      },
    });
    expect(useTenantContextStore.getState().accessToken).toBe("tok-a");
    expect(useTenantContextStore.getState().activeTenantId).toBe("tnt-a");
  });

  it("syncs rotated tokens and logout across tabs without echoing loops", () => {
    const sibling = new FakeBroadcastChannel("craftelist:tenant:session");
    const received: unknown[] = [];
    sibling.onmessage = (ev) => received.push(ev.data);

    useTenantContextStore.getState().setSession({
      accessToken: "tok-1",
      refreshToken: "ref-1",
      userEmail: "owner@ovenibu.id",
      tenantId: "tnt-1",
      role: "OWNER",
    });
    received.length = 0;

    sibling.postMessage({
      type: "TOKENS_UPDATED",
      payload: { accessToken: "tok-2", refreshToken: "ref-2" },
    });
    expect(useTenantContextStore.getState().accessToken).toBe("tok-2");
    expect(useTenantContextStore.getState().refreshToken).toBe("ref-2");
    expect(received).toHaveLength(0);

    sibling.postMessage({ type: "LOGOUT" });
    expect(useTenantContextStore.getState().accessToken).toBeNull();
    expect(useTenantContextStore.getState().activeTenantId).toBeNull();
    expect(storage.getItem("craftelist_tenant_session")).toBeNull();
    expect(received).toHaveLength(0);
  });

  it("settles sessionReady to true after timeout when no sibling tab replies", () => {
    useTenantContextStore.getState().hydrate();
    expect(useTenantContextStore.getState().sessionReady).toBe(false);

    vi.advanceTimersByTime(125);
    expect(useTenantContextStore.getState().sessionReady).toBe(true);
    expect(useTenantContextStore.getState().accessToken).toBeNull();
  });

  it("hydrates synchronously from sessionStorage when already present", () => {
    storage.setItem(
      "craftelist_tenant_session",
      JSON.stringify({
        accessToken: "tok-local",
        refreshToken: "ref-local",
        userEmail: "owner@ovenibu.id",
        activeTenantId: "tnt-local",
        activeOutletId: null,
        activeRole: "OWNER",
      }),
    );
    useTenantContextStore.getState().hydrate();
    expect(useTenantContextStore.getState().sessionReady).toBe(true);
    expect(useTenantContextStore.getState().accessToken).toBe("tok-local");
  });

  it("syncs activeOutletId across authenticated sibling tabs without echo loops", () => {
    const sibling = new FakeBroadcastChannel("craftelist:tenant:session");
    const received: unknown[] = [];
    sibling.onmessage = (ev) => received.push(ev.data);

    useTenantContextStore.getState().setSession({
      accessToken: "tok-out",
      refreshToken: "ref-out",
      userEmail: "owner@ovenibu.id",
      tenantId: "tnt-out",
      role: "OWNER",
    });
    received.length = 0;

    // Outgoing change broadcasts OUTLET_UPDATED
    useTenantContextStore.getState().setActiveOutlet("out-bdg-02");
    expect(received).toEqual([
      { type: "OUTLET_UPDATED", payload: { activeOutletId: "out-bdg-02" } },
    ]);
    received.length = 0;

    // Incoming change updates state + sessionStorage without re-broadcasting
    sibling.postMessage({
      type: "OUTLET_UPDATED",
      payload: { activeOutletId: "out-bdg-01" },
    });
    expect(useTenantContextStore.getState().activeOutletId).toBe("out-bdg-01");
    expect(storage.getItem("craftelist_tenant_session")).toContain("out-bdg-01");
    expect(received).toHaveLength(0);

    // Null ("Semua Outlet") syncs cleanly
    sibling.postMessage({
      type: "OUTLET_UPDATED",
      payload: { activeOutletId: null },
    });
    expect(useTenantContextStore.getState().activeOutletId).toBeNull();
    expect(received).toHaveLength(0);
  });

  it("ignores OUTLET_UPDATED when tab is logged out", () => {
    const sibling = new FakeBroadcastChannel("craftelist:tenant:session");
    useTenantContextStore.getState().hydrate();
    sibling.postMessage({
      type: "OUTLET_UPDATED",
      payload: { activeOutletId: "out-ghost" },
    });
    expect(useTenantContextStore.getState().activeOutletId).toBeNull();
  });
});
