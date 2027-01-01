import {
  canRoleAccess,
  isModuleArchivedReadOnly,
  isModuleVisible,
  tierRank,
  type ModuleTier,
  type ResolvedTenantEntitlement,
} from "../lib/entitlements-api";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Opens in a new window/tab following the POS "Jendela/Tab" preference instead of navigating. */
  external?: boolean;
  /** Nested submenu items rendered in a collapsible tree directly below this item. */
  children?: NavItem[];
  /** Optional dynamic feature module guard (ADR-022). */
  moduleCode?: string;
  /** Minimum active tier required (archived higher tiers stay readable). */
  minTier?: ModuleTier;
  /** Optional RBAC restriction for sidebar visibility (backend remains authoritative). */
  allowedRoles?: readonly string[];
  /** Marks planned routes not yet backed by live endpoints so zero dead links appear. */
  implemented?: boolean;
}

export interface NavGroup {
  title: string;
  /** Optional dynamic feature module gate for the whole group (ADR-022). */
  moduleCode?: string;
  /** Optional RBAC visibility guard for the whole group. */
  allowedRoles?: readonly string[];
  items: NavItem[];
}

export interface ResolvedNavItem extends NavItem {
  archivedReadOnly?: boolean;
}

export interface ResolvedNavGroup extends Omit<NavGroup, "items"> {
  items: ResolvedNavItem[];
  archivedReadOnly?: boolean;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Ringkasan",
    items: [
      {
        href: "/",
        label: "Owner Cockpit",
        icon: "M3 13h8V3H3v10Zm10 8h8V11h-8v10ZM3 21h8v-6H3v6Zm10-18v6h8V3h-8Z",
      },
    ],
  },
  {
    title: "Penjualan & POS",
    items: [
      {
        href: "/pos",
        label: "Web POS",
        icon: "M4 7h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Zm0 0 2-3h12l2 3M9 12h6",
        children: [
          {
            href: "/pos/customer-display",
            label: "Layar Pelanggan",
            external: true,
            icon: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5Zm5 16h8m-4-4v4",
          },
          {
            href: "/pos/queue",
            label: "Antrian TV",
            external: true,
            icon: "M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Zm4 13h8M8 5l4-3 4 3",
          },
        ],
      },
      {
        href: "/pos/shifts",
        label: "Register & Shift Kas",
        icon: "M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
      },
      {
        href: "/orders",
        label: "Pesanan & PO",
        icon: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 12h6m-6 4h4",
      },
      {
        href: "/orders/po-quotas",
        label: "Kuota PO",
        icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z",
      },
      {
        href: "/promotions",
        label: "Promo & Voucher",
        icon: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 0 1 0 2.828l-7 7a2 2 0 0 1-2.828 0l-7-7A2 2 0 0 1 3 12V7a4 4 0 0 1 4-4Z",
      },
    ],
  },
  {
    title: "Produk & Resep",
    items: [
      {
        href: "/catalog",
        label: "Bahan & Katalog",
        allowedRoles: ["OWNER", "ADMIN_OUTLET", "KITCHEN_WAREHOUSE"],
        icon: "M20 7l-8-4-8 4m16 0-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
      },
      {
        href: "/media",
        label: "Galeri Media",
        icon: "M4 16l4.586-4.586a2 2 0 0 1 2.828 0L16 16m-2-2l1.586-1.586a2 2 0 0 1 2.828 0L20 14m-6-6h.01M6 20h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z",
      },
      {
        href: "/recipes",
        label: "Resep & BOM",
        allowedRoles: ["OWNER", "ADMIN_OUTLET", "KITCHEN_WAREHOUSE"],
        icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253",
      },
      {
        href: "/hpp-simulator",
        label: "Kalkulator HPP",
        allowedRoles: ["OWNER", "ADMIN_OUTLET", "KITCHEN_WAREHOUSE"],
        icon: "M9 7h6m-6 4h6m-6 4h2m4 0h.01M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
      },
      {
        href: "/catalog/plans",
        label: "Rencana Produk",
        allowedRoles: ["OWNER"],
        icon: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m-6 9 2 2 4-4",
      },
    ],
  },
  {
    title: "Stok & Produksi",
    items: [
      {
        href: "/inventory",
        label: "Pembelian & Stok",
        icon: "M3 10h18M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9M7 10l2-5h6l2 5",
      },
      {
        href: "/production",
        label: "Produksi & Shortage",
        icon: "M12 3v3m0 12v3M5.64 5.64l2.12 2.12m8.48 8.48 2.12 2.12M3 12h3m12 0h3M5.64 18.36l2.12-2.12m8.48-8.48 2.12-2.12",
      },
    ],
  },
  {
    title: "SDM & Karyawan",
    moduleCode: "hr",
    allowedRoles: ["OWNER", "ADMIN_OUTLET", "HR_ADMIN"],
    items: [
      {
        href: "/hr/employees",
        label: "Data Karyawan",
        icon: "M17 20h5v-2a3 3 0 0 0-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 0 1 5.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 0 1 9.288 0M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
        moduleCode: "hr",
        minTier: "LITE",
      },
      {
        href: "/hr/attendance",
        label: "Jadwal & Absensi",
        icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z",
        moduleCode: "hr",
        minTier: "LITE",
      },
      {
        href: "/hr/leaves",
        label: "Cuti & Lembur",
        icon: "M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
        moduleCode: "hr",
        minTier: "FULL",
      },
      {
        href: "/hr/payroll",
        label: "Kasbon & Payroll",
        icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 1v8m0 0v1",
        moduleCode: "hr",
        minTier: "FULL",
      },
    ],
  },
  {
    title: "Keuangan",
    moduleCode: "finance",
    allowedRoles: ["OWNER", "ADMIN_OUTLET", "FINANCE_ADMIN"],
    items: [
      {
        href: "/finance/ledger",
        label: "Buku Kas",
        icon: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3Z",
        moduleCode: "finance",
        minTier: "LITE",
      },
      {
        href: "/finance/payables-ar",
        label: "Utang & Piutang",
        icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2Z",
        moduleCode: "finance",
        minTier: "LITE",
      },
      {
        href: "/finance/capex",
        label: "CapEx & ROI",
        icon: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
        moduleCode: "finance",
        minTier: "LITE",
      },
      {
        href: "/finance/gl",
        label: "Akuntansi GL",
        icon: "M4 6h16M4 10h16M4 14h16M4 18h16",
        moduleCode: "finance",
        minTier: "FULL",
      },
      {
        href: "/finance/reconciliation",
        label: "Rekonsiliasi Gateway",
        icon: "M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
        moduleCode: "finance",
        minTier: "FULL",
      },
    ],
  },
  {
    title: "Laporan & Analitik",
    moduleCode: "reporting",
    allowedRoles: ["OWNER", "ADMIN_OUTLET", "FINANCE_ADMIN", "HR_ADMIN"],
    items: [
      {
        href: "/reports/pnl",
        label: "Laba Rugi",
        icon: "M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2Zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2Z",
        moduleCode: "reporting",
        minTier: "LITE",
        allowedRoles: ["OWNER", "FINANCE_ADMIN"],
      },
      {
        href: "/reports/sales",
        label: "Penjualan & SKU",
        icon: "M3 17l6-6 4 4 8-8m0 0h-5m5 0v5",
        moduleCode: "reporting",
        minTier: "LITE",
        allowedRoles: ["OWNER", "ADMIN_OUTLET", "FINANCE_ADMIN"],
      },
      {
        href: "/reports/inventory",
        label: "Stok & Waste FEFO",
        icon: "M20 7l-8-4-8 4m16 0-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
        moduleCode: "reporting",
        minTier: "LITE",
        allowedRoles: ["OWNER", "ADMIN_OUTLET", "FINANCE_ADMIN"],
      },
      {
        href: "/reports/hr",
        label: "SDM & Payroll",
        icon: "M17 20h5v-2a3 3 0 0 0-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 0 1 5.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 0 1 9.288 0M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
        moduleCode: "reporting",
        minTier: "LITE",
        allowedRoles: ["OWNER", "ADMIN_OUTLET", "HR_ADMIN"],
      },
      {
        href: "/reports/exports",
        label: "Pusat Ekspor",
        icon: "M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 10l5 5m0 0 5-5m-5 5V4",
        moduleCode: "reporting",
        minTier: "LITE",
        allowedRoles: ["OWNER", "ADMIN_OUTLET", "FINANCE_ADMIN", "HR_ADMIN"],
      },
    ],
  },
  {
    title: "Cabang & Data",
    items: [
      {
        href: "/outlets",
        label: "Outlet & Cabang",
        icon: "M17.657 16.657 13.414 20.9a2 2 0 0 1-2.828 0l-4.243-4.243a8 8 0 1 1 11.314 0Z",
      },
      { href: "/masters", label: "Master Data", icon: "M4 6h16M4 12h16M4 18h16" },
      {
        href: "/onboarding/import",
        label: "Impor Data",
        icon: "M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 10l5-5m0 0 5 5m-5-5v12",
      },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      {
        href: "/settings/profile",
        label: "Profil & Pajak",
        icon: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z",
      },
      {
        href: "/settings/staff",
        label: "Akun & Hak Akses",
        icon: "M17 20h5v-2a3 3 0 0 0-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 0 1 5.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 0 1 9.288 0M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
      },
      {
        href: "/settings/billing",
        label: "Langganan & Kuota",
        icon: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3Z",
      },
      {
        href: "/settings/payment-gateway",
        label: "Payment Gateway",
        icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0 1 12 2.944a11.955 11.955 0 0 1-8.618 3.04A12.02 12.02 0 0 0 3 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016Z",
      },
      {
        href: "/settings/privacy",
        label: "Privasi UU PDP",
        icon: "M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2Zm10-10V7a4 4 0 0 0-8 0v4h8Z",
      },
    ],
  },
];

export const FOOTER_LINKS = [
  { label: "Profil & Pajak", href: "/settings/profile" },
  { label: "Privasi UU PDP", href: "/settings/privacy" },
  { label: "Langganan", href: "/settings/billing" },
];

/**
 * Dynamically filters sidebar groups & items strictly from API-loaded entitlements
 * (`active_tier` + `archived_tiers`) and caller role. Zero hardcoded plan names.
 */
export function filterNavGroups(
  groups: readonly NavGroup[],
  entitlements: readonly ResolvedTenantEntitlement[] | undefined,
  role: string | null | undefined,
): ResolvedNavGroup[] {
  const out: ResolvedNavGroup[] = [];

  for (const group of groups) {
    if (!canRoleAccess(role, group.allowedRoles)) continue;
    if (group.moduleCode && entitlements && !isModuleVisible(entitlements, group.moduleCode)) {
      continue;
    }

    const items: ResolvedNavItem[] = [];
    for (const item of group.items) {
      if (item.implemented === false) continue;
      if (!canRoleAccess(role, item.allowedRoles)) continue;

      if (item.moduleCode && entitlements) {
        const ent = entitlements.find((e) => e.module_code === item.moduleCode);
        if (!ent) continue;
        const req = item.minTier ?? "LITE";
        const activeOk = tierRank(ent.active_tier) >= tierRank(req);
        const archivedOk = ent.archived_tiers.some((t) => tierRank(t) >= tierRank(req));
        if (!activeOk && !archivedOk) continue;
        items.push({ ...item, archivedReadOnly: !activeOk && archivedOk });
      } else {
        items.push({ ...item });
      }
    }

    if (items.length === 0) continue;
    const groupArchived =
      Boolean(group.moduleCode && entitlements) &&
      isModuleArchivedReadOnly(entitlements, group.moduleCode!, "LITE");
    out.push({ ...group, items, archivedReadOnly: groupArchived });
  }

  return out;
}

function flattenNavItems(items: NavItem[]): NavItem[] {
  const flat: NavItem[] = [];
  for (const item of items) {
    flat.push(item);
    if (item.children?.length) flat.push(...flattenNavItems(item.children));
  }
  return flat;
}

export function findBreadcrumb(pathname: string): { group: string; label: string } {
  for (const g of NAV_GROUPS) {
    for (const item of flattenNavItems(g.items)) {
      if (pathname === item.href) return { group: g.title, label: item.label };
    }
  }
  let best: { group: string; label: string; len: number } | null = null;
  for (const g of NAV_GROUPS) {
    for (const item of flattenNavItems(g.items)) {
      if (item.href !== "/" && pathname.startsWith(`${item.href}/`)) {
        if (!best || item.href.length > best.len) {
          best = { group: g.title, label: item.label, len: item.href.length };
        }
      }
    }
  }
  return best ? { group: best.group, label: best.label } : { group: "Ringkasan", label: "Owner Cockpit" };
}

export function isNavHrefActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === "/" || href === "/pos" || href === "/orders") return false;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Longest-prefix guard: prevent `/catalog` from lighting up on `/catalog/plans/*`.
  for (const g of NAV_GROUPS) {
    for (const item of flattenNavItems(g.items)) {
      if (
        item.href !== href &&
        item.href.length > href.length &&
        (pathname === item.href || pathname.startsWith(`${item.href}/`))
      ) {
        return false;
      }
    }
  }
  return true;
}
