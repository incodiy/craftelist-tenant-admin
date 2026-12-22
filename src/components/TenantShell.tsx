"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ThemeToggle } from "@craftelist/ui/primitives";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useTenantContextStore } from "../stores/tenant-context";

const NAV_ITEMS = [
  { href: "/pos", label: "Web POS" },
  { href: "/pos/shifts", label: "Shift Kasir" },
  { href: "/orders", label: "Pesanan & PO" },
  { href: "/orders/po-quotas", label: "Kuota PO" },
  { href: "/outlets", label: "Outlet" },
  { href: "/masters", label: "Master Data" },
  { href: "/catalog", label: "Bahan & Katalog" },
  { href: "/recipes", label: "Resep & BOM" },
  { href: "/hpp-simulator", label: "Kalkulator HPP" },
  { href: "/inventory", label: "Pembelian & Stok" },
  { href: "/production", label: "Produksi & Shortage" },
  { href: "/onboarding/import", label: "Impor CSV/XLSX" },
  { href: "/settings/profile", label: "Profil & Pajak" },
  { href: "/settings/staff", label: "Staf & RBAC" },
  { href: "/settings/billing", label: "Langganan & Kuota" },
  { href: "/settings/payment-gateway", label: "Payment Gateway" },
  { href: "/settings/privacy", label: "Privasi UU PDP" },
];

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
  const activeTenantId = useTenantContextStore((s) => s.activeTenantId);
  const switchTenant = useTenantContextStore((s) => s.switchTenant);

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

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="w-full border-b border-[var(--border)] bg-[var(--surface)] p-4 md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-2">
          <span className="text-base font-bold text-[var(--primary)]">Craftelist</span>
          <ThemeToggle />
        </div>
        {tenants.length > 1 ? (
          <div className="mt-4">
            <label htmlFor="tenant-switcher" className="text-xs font-semibold text-[var(--text-muted)]">
              Bisnis Aktif
            </label>
            <select
              id="tenant-switcher"
              value={activeTenantId ?? ""}
              onChange={(e) => switchTenant(e.target.value, () => queryClient.clear())}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <nav className="mt-5 flex flex-wrap gap-2 md:flex-col" aria-label="Navigasi Tenant">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
