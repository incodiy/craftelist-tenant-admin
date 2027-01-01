"use client";

import {
  Calendar,
  ClipboardCheck,
  Clock,
  Flame,
  FolderOpen,
  Layers,
  Package,
  ReceiptText,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Truck,
  Upload,
  Zap,
} from "@craftelist/ui/primitives";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";
import { useTenantContextStore } from "@/stores/tenant-context";

const SALES_TABS: readonly ModuleSubNavItem[] = [
  { href: "/pos", label: "Web POS", hint: "Kasir cepat & struk", Icon: ShoppingBag, exact: true },
  { href: "/pos/shifts", label: "Register & Shift Kas", hint: "Buka/tutup shift & kas", Icon: Clock },
  { href: "/orders", label: "Pesanan & PO", hint: "Antrean & verifikasi", Icon: ReceiptText, exact: true },
  { href: "/orders/po-quotas", label: "Kuota PO", hint: "Kapasitas harian", Icon: Calendar },
  { href: "/promotions", label: "Promo & Voucher", hint: "Diskon & bundling", Icon: Zap },
];

const PRODUCT_TABS: ReadonlyArray<ModuleSubNavItem & { allowedRoles?: readonly string[] }> = [
  { href: "/catalog", label: "Bahan & Katalog", hint: "Bahan, produk & modifier", Icon: Package, exact: true, allowedRoles: ["OWNER", "ADMIN_OUTLET", "KITCHEN_WAREHOUSE"] },
  { href: "/catalog/plans", label: "Rencana Produk", hint: "R&D, supplier & skenario", Icon: ClipboardCheck, allowedRoles: ["OWNER"] },
  { href: "/media", label: "Galeri Media", hint: "Foto, video & aset brand", Icon: FolderOpen },
  { href: "/recipes", label: "Resep & BOM", hint: "Komposisi & sub-resep", Icon: Layers, allowedRoles: ["OWNER", "ADMIN_OUTLET", "KITCHEN_WAREHOUSE"] },
  { href: "/hpp-simulator", label: "Kalkulator HPP", hint: "Simulasi biaya & margin", Icon: SlidersHorizontal, allowedRoles: ["OWNER", "ADMIN_OUTLET", "KITCHEN_WAREHOUSE"] },
];

const STOCK_TABS: readonly ModuleSubNavItem[] = [
  { href: "/inventory", label: "Pembelian & Stok", hint: "PO, lot FEFO & opname", Icon: Truck },
  { href: "/production", label: "Produksi & Shortage", hint: "Batch dapur & PO", Icon: Flame },
];

const BRANCH_DATA_TABS: readonly ModuleSubNavItem[] = [
  { href: "/outlets", label: "Outlet & Cabang", hint: "Lokasi GPS & jam buka", Icon: Store },
  { href: "/masters", label: "Master Data", hint: "Pemasok, satuan & kanal", Icon: ClipboardCheck },
  { href: "/onboarding/import", label: "Impor Data", hint: "CSV massal & riwayat", Icon: Upload },
];

export function SalesSubNav() {
  return <ModuleSubNav items={SALES_TABS} ariaLabel="Navigasi Penjualan dan POS" />;
}

export function ProductSubNav() {
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const roleUpper = activeRole?.toUpperCase() ?? "";
  const items = PRODUCT_TABS.filter((tab) => {
    if (!tab.allowedRoles) return true;
    return roleUpper ? tab.allowedRoles.includes(roleUpper) : false;
  });
  return <ModuleSubNav items={items} ariaLabel="Navigasi Produk dan Resep" />;
}

export function StockSubNav() {
  return <ModuleSubNav items={STOCK_TABS} ariaLabel="Navigasi Stok dan Produksi" />;
}

export function BranchDataSubNav() {
  return <ModuleSubNav items={BRANCH_DATA_TABS} ariaLabel="Navigasi Cabang dan Data" />;
}
