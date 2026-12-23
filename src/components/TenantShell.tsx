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

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Kasir & Penjualan",
    items: [
      { href: "/pos", label: "Web POS", icon: "M4 7h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Zm0 0 2-3h12l2 3M9 12h6" },
      { href: "/pos/shifts", label: "Shift Kasir", icon: "M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" },
      { href: "/orders", label: "Pesanan & PO", icon: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 12h6m-6 4h4" },
      { href: "/orders/po-quotas", label: "Kuota PO", icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z" },
      { href: "/finance", label: "Keuangan & Laba Rugi", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" },
    ],
  },
  {
    title: "Katalog & Dapur",
    items: [
      { href: "/catalog", label: "Bahan & Katalog", icon: "M20 7l-8-4-8 4m16 0-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" },
      { href: "/recipes", label: "Resep & BOM", icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" },
      { href: "/hpp-simulator", label: "Kalkulator HPP", icon: "M9 7h6m-6 4h6m-6 4h2m4 0h.01M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" },
      { href: "/inventory", label: "Pembelian & Stok", icon: "M3 10h18M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9M7 10l2-5h6l2 5" },
      { href: "/production", label: "Produksi & Shortage", icon: "M12 3v3m0 12v3M5.64 5.64l2.12 2.12m8.48 8.48 2.12 2.12M3 12h3m12 0h3M5.64 18.36l2.12-2.12m8.48-8.48 2.12-2.12" },
    ],
  },
  {
    title: "Cabang & Data",
    items: [
      { href: "/outlets", label: "Outlet", icon: "M17.657 16.657 13.414 20.9a2 2 0 0 1-2.828 0l-4.243-4.243a8 8 0 1 1 11.314 0Z" },
      { href: "/masters", label: "Master Data", icon: "M4 6h16M4 12h16M4 18h16" },
      { href: "/onboarding/import", label: "Impor CSV/XLSX", icon: "M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 10l5-5m0 0 5 5m-5-5v12" },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      { href: "/settings/profile", label: "Profil & Pajak", icon: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z" },
      { href: "/settings/staff", label: "Staf & RBAC", icon: "M17 20h5v-2a3 3 0 0 0-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 0 1 5.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 0 1 9.288 0M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" },
      { href: "/settings/billing", label: "Langganan & Kuota", icon: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3Z" },
      { href: "/settings/payment-gateway", label: "Payment Gateway", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0 1 12 2.944a11.955 11.955 0 0 1-8.618 3.04A12.02 12.02 0 0 0 3 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016Z" },
      { href: "/settings/privacy", label: "Privasi UU PDP", icon: "M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2Zm10-10V7a4 4 0 0 0-8 0v4h8Z" },
    ],
  },
];

const FOOTER_LINKS = [
  { label: "Profil & Pajak", href: "/settings/profile" },
  { label: "Privasi UU PDP", href: "/settings/privacy" },
  { label: "Langganan", href: "/settings/billing" },
];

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

function findBreadcrumb(pathname: string): { group: string; label: string } {
  for (const g of NAV_GROUPS) {
    for (const item of g.items) {
      if (pathname === item.href) return { group: g.title, label: item.label };
    }
  }
  for (const g of NAV_GROUPS) {
    for (const item of g.items) {
      if (item.href !== "/" && pathname.startsWith(`${item.href}/`)) {
        return { group: g.title, label: item.label };
      }
    }
  }
  return { group: "Workspace", label: "Dashboard" };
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
  const [loggingOut, setLoggingOut] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiHealthState>("checking");
  const [themePref, setThemePref] = useState<CraftelistThemePreference>("light");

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

  const profileQuery = useQuery({
    queryKey: ["tenant", "profile", activeTenantId],
    queryFn: () =>
      tenantRequest<{ business_name: string }>(
        "/tenant/profile",
        { method: "GET" },
        { token: accessToken, tenantId: activeTenantId },
      ),
    enabled: Boolean(accessToken && activeTenantId && pathname !== "/login"),
    staleTime: 5 * 60_000,
  });

  const meQuery = useQuery({
    queryKey: ["auth", "me", activeTenantId],
    queryFn: () =>
      tenantRequest<{
        memberships?: Array<{ tenant_id: string; role: string }>;
      }>("/auth/me", { method: "GET" }, { token: accessToken, tenantId: activeTenantId }),
    enabled: Boolean(accessToken && activeTenantId && pathname !== "/login"),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    const memberships = meQuery.data?.data?.memberships ?? [];
    const matched = memberships.find((m) => m.tenant_id === activeTenantId);
    if (matched?.role && matched.role !== activeRole) {
      setActiveRole(matched.role);
    }
  }, [meQuery.data, activeTenantId, activeRole, setActiveRole]);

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
        className={`mb-3 flex items-center border-b border-[var(--border)] pb-3.5 ${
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
        <div className="mb-4">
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

      <nav className="flex-1 space-y-4 overflow-y-auto pr-1 pt-1 pb-2" aria-label="Navigasi Tenant">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!compact ? (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {group.title}
              </p>
            ) : null}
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
          </div>
        ))}
      </nav>

      <div className="mt-3 border-t border-[var(--border)] pt-3">
        {accessToken ? (
          compact ? (
            <div className="flex justify-center" title={footerLabel}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/15 text-[11px] font-bold text-[var(--primary)]">
                {initials}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-elevated)]/70 p-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/15 text-[11px] font-bold text-[var(--primary)]">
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
          <div className="w-64 border-r border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl">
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
        className={`hidden h-screen shrink-0 border-r border-[var(--border)] bg-[var(--surface)] p-3.5 transition-[width] duration-200 md:sticky md:top-0 md:block ${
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
                roleLabel={activeRole ?? "TENANT"}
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
