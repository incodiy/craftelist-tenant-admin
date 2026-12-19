export interface MasterEntityConfig {
  slug: string;
  label: string;
  endpoint: string;
  description: string;
}

/**
 * Canonical 10 Dynamic Master Entities (PRD-F-04, Invariant #9).
 */
export const DYNAMIC_MASTER_ENTITIES: readonly MasterEntityConfig[] = [
  { slug: "warehouses", label: "Gudang", endpoint: "/masters/warehouses", description: "Gudang bahan & dapur produksi." },
  { slug: "storage-locations", label: "Lokasi Rak", endpoint: "/masters/storage-locations", description: "Rak, chiller, atau freezer per gudang." },
  { slug: "categories", label: "Kategori", endpoint: "/masters/categories", description: "Kategori bahan baku & produk jadi." },
  { slug: "units", label: "Satuan", endpoint: "/masters/units", description: "Satuan dasar dan satuan beli." },
  { slug: "unit-conversions", label: "Konversi Satuan", endpoint: "/masters/unit-conversions", description: "Rasio konversi antar satuan." },
  { slug: "suppliers", label: "Pemasok", endpoint: "/masters/suppliers", description: "Daftar pemasok & termin bayar." },
  { slug: "waste-reasons", label: "Alasan Waste", endpoint: "/masters/waste-reasons", description: "Alasan gagal produksi & afkir lot." },
  { slug: "payment-methods", label: "Metode Bayar", endpoint: "/masters/payment-methods", description: "Kanal tunai, transfer, QRIS statis." },
  { slug: "expense-categories", label: "Kategori Beban", endpoint: "/masters/expense-categories", description: "Pengelompokan beban kas & operasional." },
  { slug: "delivery-zones", label: "Zona Kirim", endpoint: "/masters/delivery-zones", description: "Radius & ongkir flat per outlet." },
];

export const TENANT_ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  CASHIER: "Kasir",
  KITCHEN: "Dapur",
  FINANCE: "Keuangan",
  VIEWER: "Viewer",
};

export type ImportWizardStatus = "IDLE" | "PREVIEW_READY" | "COMMITTED" | "ERROR";

export function canCommitImport(status: ImportWizardStatus, errorRows: number): boolean {
  return status === "PREVIEW_READY" && errorRows === 0;
}
