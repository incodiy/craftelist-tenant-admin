"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AppFooter,
  CreditCard,
  resolveThemePreference,
  ShieldCheck,
  ThemeToggle,
  User,
  UserMenu,
  Users,
  type ApiHealthState,
  type CraftelistTheme,
  type CraftelistThemePreference,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { tenantRequest } from "../lib/api-client";
import { readApiBaseUrl } from "../lib/env";
import { useTenantContextStore } from "../stores/tenant-context";
import { getRoleMeta } from "@/features/settings/staff-config";
import { findBreadcrumb, FOOTER_LINKS, NAV_GROUPS } from "./tenant-nav";

function NavIcon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export interface TenantOption {
  id: string;
  name: string;
}

export function TenantShell({
  children,
  tenants = [],
  width = "fluid",
}: {
  children: ReactNode;
  tenants?: TenantOption[];
  width?: "fluid" | "reading";
}) {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [loggingOut, setLoggingOut] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiHealthState>("checking");
  const [themePref, setThemePref] = useState<CraftelistThemePreference>("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("craftelist_nav_groups");
      if (saved) setCollapsedGroups(JSON.parse(saved) as Record<string, boolean>);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleGroup = (title: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [title]: !prev[title] };
      try {
        window.localStorage.setItem("craftelist_nav_groups", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const accessToken = useTenantContextStore((s) => s.accessToken);
  const refreshToken = useTenantContextStore((s) => s.refreshToken);
  const userEmail = useTenantContextStore((s) => s.userEmail);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const setActiveRole = useTenantContextStore((s) => s.setActiveRole);
  const switchTenant = useTenantContextStore((s) => s.switchTenant);
  const hydrate = useTenantContextStore((s) => s.hydrate);
  const reset = useTenantContextStore((s) => s.reset);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    const ping = async () => {
      try {
        const base = readApiBaseUrl().replace(/\/api\/v1\/?$/, "");
        const res = await fetch(`${base}/health/live`, { method: "GET" });
        if (active) setApiStatus(res.ok ? "online" : "offline");
      } catch {
        if (active) setApiStatus("offline");
      }
    };
    void ping();
    const id = window.setInterval(() => void ping(), 60_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      if (refreshToken) {
        await tenantRequest(
          "/auth/logout",
          { method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) },
          { token: accessToken, tenantId: activeTenantId },
        );
      }
    } catch {
      // Best-effort revocation; always clear local session.
    } finally {
      reset(() => queryClient.clear());
      setLoggingOut(false);
      router.replace("/login");
    }
  }

  const handleQuickThemeChange = (next: CraftelistTheme) => {
    setThemePref(next);
  };

  const isDisplayStandalone =
    pathname === "/pos/customer-display" || pathname === "/pos/queue";
  const isBareRoute = pathname === "/login" || isDisplayStandalone;

  const profileQuery = useQuery({
    queryKey: ["tenant", "profile", activeTenantId],
    queryFn: () =>
      tenantRequest<{ business_name: string }>(
        "/tenant/profile",
        { method: "GET" },
        { token: accessToken, tenantId: activeTenantId },
      ),
    enabled: Boolean(accessToken && activeTenantId && !isBareRoute),
    staleTime: 5 * 60_000,
  });

  const meQuery = useQuery({
    queryKey: ["auth", "me", activeTenantId],
    queryFn: () =>
      tenantRequest<{
        memberships?: Array<{ tenant_id: string; role: string }>;
      }>("/auth/me", { method: "GET" }, { token: accessToken, tenantId: activeTenantId }),
    enabled: Boolean(accessToken && activeTenantId && !isBareRoute),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (isBareRoute) return;
    const memberships = meQuery.data?.data?.memberships ?? [];
    const matched = memberships.find((m) => m.tenant_id === activeTenantId);
    if (matched?.role && matched.role !== activeRole) {
      setActiveRole(matched.role);
    }
  }, [isBareRoute, meQuery.data, activeTenantId, activeRole, setActiveRole]);

  if (isDisplayStandalone) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <div className="fixed bottom-4 right-4 z-40 print:hidden">
          <ThemeToggle
            compact
            initialTheme={resolveThemePreference(themePref)}
            onChange={handleQuickThemeChange}
          />
        </div>
        {children}
      </div>
    );
  }

  if (pathname === "/login") {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center p-6">
        <div className="absolute right-6 top-6">
          <ThemeToggle initialTheme={resolveThemePreference(themePref)} onChange={handleQuickThemeChange} />
        </div>
        <main className="w-full max-w-lg">{children}</main>
      </div>
    );
  }

  const crumb = findBreadcrumb(pathname);
  const businessName = profileQuery.data?.data?.business_name?.trim();
  const displayName = (() => {
    if (businessName) return businessName;
    if (!userEmail) return "Pengguna Aktif";
    const local = userEmail.split("@")[0] ?? userEmail;
    return local
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  })();
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
  const activeTenantLabel = businessName || tenants.find((t) => t.id === activeTenantId)?.name;
  const footerLabel = activeTenantLabel || displayName;
  const appVersion = process.env.NEXT_PUBLIC_APP_VERSION;
  const isActive = (href: string) =>
    pathname === href || (href !== "/pos" && href !== "/orders" && pathname.startsWith(`${href}/`));

  const renderSidebar = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={`flex h-14 shrink-0 items-center border-b border-[var(--border)] px-3.5 ${
          compact ? "justify-center" : "justify-between gap-2"
        }`}
      >
        <Link href="/pos" className="flex items-center gap-2.5" title="Craftelist">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-sm font-bold text-[var(--primary-fg)] shadow-sm">
            C
          </span>
          {!compact ? (
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-[var(--text)]">Craftelist</span>
              <span className="block text-[10px] font-medium text-[var(--text-muted)]">Bakery SaaS</span>
            </div>
          ) : null}
        </Link>
      </div>

      {!compact && tenants.length > 1 ? (
        <div className="px-3.5 pt-3">
          <select
            aria-label="Bisnis Aktif"
            value={activeTenantId ?? ""}
            onChange={(e) => switchTenant(e.target.value, () => queryClient.clear())}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <nav className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3" aria-label="Navigasi Tenant">
        {NAV_GROUPS.map((group) => {
          const hasActive = group.items.some((item) => isActive(item.href));
          const isGroupCollapsed = !compact && Boolean(collapsedGroups[group.title]) && !hasActive;
          return (
            <div key={group.title}>
              {!compact ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={!isGroupCollapsed}
                  className="mb-1 flex w-full items-center justify-between rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] transition hover:bg-[var(--surface-elevated)]/70 hover:text-[var(--text)]"
                >
                  <span>{group.title}</span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-3 w-3 transition-transform duration-200 ${
                      isGroupCollapsed ? "-rotate-90" : "rotate-0"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              ) : null}
              {!isGroupCollapsed ? (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={item.label}
                        className={`flex items-center rounded-lg text-[13px] transition ${
                          compact ? "justify-center p-2.5" : "gap-2.5 px-2.5 py-2"
                        } ${
                          active
                            ? "bg-[var(--primary)]/12 font-semibold text-[var(--primary)]"
                            : "font-medium text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                        }`}
                      >
                        <NavIcon d={item.icon} />
                        {!compact ? <span className="truncate">{item.label}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="flex min-h-[52px] shrink-0 items-center border-t border-[var(--border)] px-3 py-2">
        {accessToken ? (
          compact ? (
            <div className="flex w-full justify-center" title={footerLabel}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/15 text-[11px] font-bold text-[var(--primary)]">
                {initials}
              </span>
            </div>
          ) : (
            <div className="flex w-full items-center gap-2.5 rounded-xl bg-[var(--surface-elevated)]/60 px-2.5 py-1.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/15 text-[11px] font-bold text-[var(--primary)]">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--text)]">{footerLabel}</p>
                <p className="text-[10px] font-medium text-[var(--success-fg)]">● Sesi aktif</p>
              </div>
            </div>
          )
        ) : (
          <Link
            href="/login"
            className="flex min-h-9 w-full items-center justify-center rounded-lg bg-[var(--primary)] px-2.5 text-xs font-semibold text-[var(--primary-fg)]"
          >
            {compact ? "→" : "Masuk"}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--canvas)]">
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64 border-r border-[var(--border)] bg-[var(--surface)] shadow-2xl">
            {renderSidebar(false)}
          </div>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/40 backdrop-blur-[1px]"
          />
        </div>
      ) : null}

      <aside
        className={`hidden h-screen shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-200 md:sticky md:top-0 md:block ${
          collapsed ? "w-[68px]" : "w-60"
        }`}
      >
        {renderSidebar(collapsed)}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/85 px-[clamp(1rem,2.5vw,3rem)] backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-elevated)] md:hidden"
            >
              <NavIcon d="M4 6h16M4 12h16M4 18h16" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Lebarkan sidebar" : "Kecilkan sidebar"}
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text)] transition hover:bg-[var(--surface-elevated)] md:flex"
            >
              <NavIcon d="M4 6h16M4 12h10M4 18h16" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex min-w-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2.5 py-1.5 text-xs">
                <span className="hidden truncate font-medium text-[var(--text-muted)] sm:inline">
                  {crumb.group}
                </span>
                <span className="hidden text-[var(--text-muted)]/60 sm:inline" aria-hidden="true">
                  ›
                </span>
                <span className="truncate font-bold text-[var(--text)]">{crumb.label}</span>
              </div>
              {businessName ? (
                <span className="hidden items-center gap-1.5 rounded-full border border-[var(--primary)]/25 bg-[var(--primary)]/8 px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)] lg:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" aria-hidden="true" />
                  {businessName}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/pos"
              className="hidden min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] shadow-sm transition hover:bg-[var(--primary-hover)] sm:inline-flex"
            >
              + Transaksi POS
            </Link>
            <Link
              href="/inventory"
              title="Peringatan Stok & Lot FEFO"
              aria-label="Peringatan Stok dan Lot FEFO"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]"
            >
              <NavIcon d="M15 17h5l-1.405-1.405A2.032 2.032 0 0 1 18 14.158V11a6 6 0 1 0-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
            </Link>
            <ThemeToggle
              compact
              initialTheme={resolveThemePreference(themePref)}
              onChange={handleQuickThemeChange}
            />
            {accessToken ? (
              <UserMenu
                initials={initials}
                email={userEmail ?? "Pengguna Aktif"}
                displayName={displayName}
                roleLabel={activeRole ? getRoleMeta(activeRole).label : "Anggota"}
                tenantLabel={activeTenantLabel}
                themePreference={themePref}
                onThemeChange={(pref) => setThemePref(pref)}
                loggingOut={loggingOut}
                onLogout={() => void handleLogout()}
                menuItems={[
                  { id: "profile", label: "Profil & Pajak", icon: <User className="h-3.5 w-3.5" />, onSelect: () => router.push("/settings/profile") },
                  { id: "staff", label: "Staf & RBAC", icon: <Users className="h-3.5 w-3.5" />, onSelect: () => router.push("/settings/staff") },
                  { id: "billing", label: "Langganan & Kuota", icon: <CreditCard className="h-3.5 w-3.5" />, onSelect: () => router.push("/settings/billing") },
                  { id: "privacy", label: "Privasi UU PDP", icon: <ShieldCheck className="h-3.5 w-3.5" />, onSelect: () => router.push("/settings/privacy") },
                ]}
              />
            ) : null}
          </div>
        </header>

        <main
          className={`mx-auto w-full flex-1 px-[clamp(1rem,2.5vw,3rem)] py-5 ${
            width === "reading" ? "max-w-5xl" : "max-w-[1920px]"
          }`}
        >
          {children}
        </main>

        <AppFooter
          appName="Craftelist Tenant Backoffice"
          version={appVersion}
          apiStatus={apiStatus}
          links={FOOTER_LINKS}
          renderLink={(item, className) => (
            <Link href={item.href} className={className}>
              {item.label}
            </Link>
          )}
        />
      </div>
    </div>
  );
}
