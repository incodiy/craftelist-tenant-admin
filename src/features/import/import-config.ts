import type { ImportTypeEnum, ImportTypeSlug } from "../../lib/imports-api";

export const MAX_CSV_UPLOAD_BYTES = 2 * 1024 * 1024;

export interface ImportTypeMeta {
  slug: ImportTypeSlug;
  enumKey: ImportTypeEnum;
  label: string;
  description: string;
  requiredColumns: string[];
  optionalColumns: string[];
  prereqNote: string;
  prereqHref: string;
}

export const IMPORT_TYPE_LIST: readonly ImportTypeMeta[] = [
  {
    slug: "inventory-items",
    enumKey: "INVENTORY_ITEMS",
    label: "Bahan & Kemasan",
    description: "Impor massal daftar bahan baku, kemasan, sub-resep, atau produk jadi awal.",
    requiredColumns: ["sku_code", "name", "item_type", "category_name", "base_unit_code"],
    optionalColumns: [
      "purchase_unit_code",
      "pack_size_base_qty",
      "reference_unit_cost",
      "min_stock_alert",
      "default_shelf_life_days",
      "default_storage_location_code",
      "substitution_group",
    ],
    prereqNote: "Pastikan kategori, satuan, dan lokasi rak sudah tersedia.",
    prereqHref: "/masters",
  },
  {
    slug: "products",
    enumKey: "PRODUCTS",
    label: "Produk & Katalog",
    description: "Impor produk katalog beserta varian SKU, harga jual, dan mode pemenuhan.",
    requiredColumns: [
      "product_name",
      "category_name",
      "variant_sku",
      "variant_name",
      "linked_inventory_sku",
      "selling_price",
    ],
    optionalColumns: [
      "description",
      "product_fulfillment_mode",
      "po_quota_weight",
      "weight_gram",
      "is_preorder_enabled",
      "is_ready_stock_enabled",
      "is_published_storefront",
    ],
    prereqNote: "Impor Bahan & Kemasan terlebih dahulu agar SKU tertaut tersedia.",
    prereqHref: "/catalog",
  },
  {
    slug: "recipes",
    enumKey: "RECIPES",
    label: "Resep & BOM",
    description: "Impor komposisi resep multi-baris untuk kalkulasi HPP & pemotongan FEFO.",
    requiredColumns: [
      "recipe_name",
      "output_inventory_sku",
      "expected_yield_qty",
      "ingredient_sku",
      "qty_per_base_recipe",
    ],
    optionalColumns: [
      "base_recipe_multiplier",
      "scales_with_yield",
      "is_packaging",
      "substitution_group",
    ],
    prereqNote: "SKU output dan seluruh SKU bahan harus sudah terdaftar di katalog.",
    prereqHref: "/catalog",
  },
  {
    slug: "opening-lots",
    enumKey: "OPENING_LOTS",
    label: "Saldo Awal Lot",
    description: "Impor stok awal per lot FEFO lengkap dengan lokasi simpan dan masa simpan.",
    requiredColumns: [
      "outlet_code",
      "storage_location_code",
      "inventory_sku",
      "lot_code",
      "qty_initial",
      "unit_cost",
    ],
    optionalColumns: ["expiry_date"],
    prereqNote: "Outlet, lokasi simpan, dan SKU harus tersedia. Lot kedaluwarsa ditolak (SP-02).",
    prereqHref: "/outlets",
  },
];

export function getImportTypeMeta(slugOrEnum: string): ImportTypeMeta {
  const norm = slugOrEnum.trim().toLowerCase().replace(/_/g, "-");
  return IMPORT_TYPE_LIST.find((t) => t.slug === norm) ?? IMPORT_TYPE_LIST[0];
}

export function labelImportStatus(status: string): string {
  switch (status.trim().toUpperCase()) {
    case "VALIDATING":
      return "Memvalidasi";
    case "PREVIEW_READY":
      return "Menunggu Konfirmasi";
    case "COMMITTED":
      return "Berhasil Diimpor";
    case "FAILED":
      return "Gagal Validasi";
    default:
      return status || "—";
  }
}

export function toneForImportStatus(
  status: string,
  errorRows = 0,
): "success" | "warning" | "danger" | "info" {
  const norm = status.trim().toUpperCase();
  if (norm === "COMMITTED") return "success";
  if (norm === "FAILED" || (norm === "PREVIEW_READY" && errorRows > 0)) return "danger";
  if (norm === "PREVIEW_READY") return "warning";
  return "info";
}

export function canRunImports(role: string | null | undefined): boolean {
  const norm = (role ?? "").trim().toUpperCase();
  return norm === "OWNER" || norm === "ADMIN_OUTLET" || norm === "ADMIN";
}

export function validateCsvFileClient(file: { name: string; size: number }): string | null {
  const lower = file.name.trim().toLowerCase();
  if (!lower.endsWith(".csv")) {
    return "Saat ini hanya file berformat .csv (UTF-8) yang didukung. Simpan file Excel Anda sebagai CSV UTF-8 terlebih dahulu.";
  }
  if (file.size <= 0) {
    return "File CSV kosong.";
  }
  if (file.size > MAX_CSV_UPLOAD_BYTES) {
    return "Ukuran file melebihi batas maksimal 2 MB.";
  }
  return null;
}

export type ImportHubTab = "wizard" | "history" | "export";

export function parseImportHubTab(raw: string | null | undefined): ImportHubTab {
  if (raw === "history") return "history";
  if (raw === "export") return "export";
  return "wizard";
}

export function formatImportDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
