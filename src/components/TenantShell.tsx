"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ThemeToggle } from "@craftelist/ui/primitives";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { tenantRequest } from "../lib/api-client";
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

function NavIcon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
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
}: {
  children: ReactNode;
  tenants?: TenantOption[];
}) {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const accessToken = useTenantContextStore((s) => s.accessToken);
  const refreshToken = useTenantContextStore((s) => s.refreshToken);
  const userEmail = useTenantContextStore((s) => s.userEmail);
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const switchTenant = useTenantContextStore((s) => s.switchTenant);
  const hydrate = useTenantContextStore((s) => s.hydrate);
  const reset = useTenantContextStore((s) => s.reset);

  // Globally hydrate session on mount so no feature screen gets stuck waiting for sessionStorage.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      if (refreshToken) {
        await tenantRequest(
          "/auth/logout",
          {
            method: "POST",
            body: JSON.stringify({ refresh_token: refreshToken }),
          },
          { token: accessToken, tenantId: activeTenantId },
        );
      }
    } catch {
      // Best-effort server revocation; always clear local session cleanly.
    } finally {
      reset(() => queryClient.clear());
      setLoggingOut(false);
      router.replace("/login");
    }
  }

  if (pathname === "/login") {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center p-6">
        <div className="absolute right-6 top-6">
          <ThemeToggle />
        </div>
        <main className="w-full max-w-lg">{children}</main>
      </div>
    );
  }

  const initials = (userEmail ?? "CF").slice(0, 2).toUpperCase();

  const isActive = (href: string) =>
    pathname === href || (href !== "/pos" && href !== "/orders" && pathname.startsWith(`${href}/`));

  const sidebarBody = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 pb-4">
        <Link href="/pos" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary)] text-sm font-bold text-white shadow-sm">
            C
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-[var(--text)]">Craftelist</span>
            <span className="block text-[10px] font-medium text-[var(--text-muted)]">Tenant Backoffice</span>
          </div>
        </Link>
        <ThemeToggle />
      </div>

      {tenants.length > 1 ? (
        <div className="mb-4">
          <label htmlFor="tenant-switcher" className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Bisnis Aktif
          </label>
          <select
            id="tenant-switcher"
            value={activeTenantId ?? ""}
            onChange={(e) => switchTenant(e.target.value, () => queryClient.clear())}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <nav className="flex-1 space-y-4 overflow-y-auto pr-1" aria-label="Navigasi Tenant">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition ${
                      active
                        ? "bg-[var(--primary)]/12 font-semibold text-[var(--primary)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_25%,transparent)]"
                        : "font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    }`}
                  >
                    <NavIcon d={item.icon} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-4 border-t border-[var(--border)] pt-3">
        {accessToken ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-elevated)] p-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/15 text-xs font-bold text-[var(--primary)]">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--text)]">
                  {userEmail ?? "Pengguna Aktif"}
                </p>
                <p className="text-[10px] text-emerald-600">Sesi aktif</p>
              </div>
            </div>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              className="flex min-h-9 w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/5 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/15 disabled:opacity-50"
            >
              <NavIcon d="M17 16l4-4m0 0-4-4m4 4H7m6 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1" />
              <span>{loggingOut ? "Keluar..." : "Keluar / Logout"}</span>
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex min-h-10 w-full items-center justify-center rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-white transition hover:opacity-90"
          >
            Masuk ke Akun
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka menu navigasi"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)]"
        >
          <NavIcon d="M4 6h16M4 12h16M4 18h16" />
        </button>
        <span className="text-sm font-bold text-[var(--primary)]">Craftelist</span>
        <ThemeToggle />
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64 bg-[var(--surface)] p-4 shadow-2xl">{sidebarBody}</div>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      ) : null}

      {/* Desktop Sticky Sidebar */}
      <aside className="hidden h-screen w-64 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] p-4 md:sticky md:top-0 md:block">
        {sidebarBody}
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
