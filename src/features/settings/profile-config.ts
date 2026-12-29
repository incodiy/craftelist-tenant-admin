import { isValidHexColor } from "@craftelist/ui/primitives";

export const TIMEZONE_OPTIONS = [
  { value: "Asia/Jakarta", label: "WIB — Asia/Jakarta (UTC+7)", description: "Sumatera, Jawa, Kalbar, Kalteng" },
  { value: "Asia/Makassar", label: "WITA — Asia/Makassar (UTC+8)", description: "Bali, NTT, NTB, Sulawesi, Kaltim, Kalsel" },
  { value: "Asia/Jayapura", label: "WIT — Asia/Jayapura (UTC+9)", description: "Maluku & Papua" },
  { value: "Asia/Singapore", label: "SGT — Asia/Singapore (UTC+8)" },
  { value: "Asia/Kuala_Lumpur", label: "MYT — Asia/Kuala_Lumpur (UTC+8)" },
  { value: "Asia/Bangkok", label: "ICT — Asia/Bangkok (UTC+7)" },
  { value: "UTC", label: "UTC (UTC+0)" },
];

export interface TenantProfileFormValues {
  business_name: string;
  timezone: string;
  tax_enabled: boolean;
  tax_rate_pct: string;
  service_charge_pct: string;
  default_benchmark_margin_pct: string;
  logo_asset_id: string | null;
  hero_banner_asset_id: string | null;
  tagline: string;
  story_html: string;
  brand_primary_color: string;
  display_font_key: string;
  whatsapp_number: string;
  instagram_handle: string;
}

export function canEditProfile(role: string | null | undefined): boolean {
  const norm = (role ?? "").trim().toUpperCase();
  return norm === "OWNER" || norm === "ADMIN_OUTLET" || norm === "ADMIN";
}

export function labelTenantStatus(raw: string): string {
  switch (raw.trim().toUpperCase()) {
    case "ACTIVE":
      return "Aktif";
    case "TRIAL":
      return "Masa Coba";
    case "GRACE_PERIOD":
      return "Masa Tenggang";
    case "SUSPENDED":
      return "Ditangguhkan";
    default:
      return raw || "—";
  }
}

export function toneForTenantStatus(raw: string): "success" | "warning" | "danger" | "info" {
  switch (raw.trim().toUpperCase()) {
    case "ACTIVE":
      return "success";
    case "GRACE_PERIOD":
      return "warning";
    case "SUSPENDED":
      return "danger";
    default:
      return "info";
  }
}

export function validateProfileForm(v: TenantProfileFormValues): string | null {
  const name = v.business_name.trim();
  if (!name) return "Nama usaha wajib diisi.";
  if (name.length > 160) return "Nama usaha maksimal 160 karakter.";
  if (!TIMEZONE_OPTIONS.some((t) => t.value === v.timezone)) {
    return "Pilih zona waktu IANA yang didukung.";
  }
  const tax = Number(v.tax_rate_pct);
  if (!Number.isFinite(tax) || tax < 0 || tax > 100) {
    return "Tarif pajak PB1/PPN harus berupa angka antara 0 dan 100.";
  }
  const svc = Number(v.service_charge_pct);
  if (!Number.isFinite(svc) || svc < 0 || svc > 100) {
    return "Biaya layanan (service charge) harus berupa angka antara 0 dan 100.";
  }
  const bm = Number(v.default_benchmark_margin_pct);
  if (!Number.isFinite(bm) || bm < 0 || bm >= 100) {
    return "Margin benchmark harus berupa angka antara 0 dan < 100.";
  }
  if (v.tagline.trim().length > 180) {
    return "Tagline storefront maksimal 180 karakter.";
  }
  if (v.brand_primary_color.trim() && !isValidHexColor(v.brand_primary_color)) {
    return "Warna utama brand wajib berformat hex #RRGGBB (contoh: #A95335).";
  }
  const waDigits = v.whatsapp_number.replace(/[^\d]/g, "");
  if (v.whatsapp_number.trim() && (waDigits.length < 8 || waDigits.length > 16)) {
    return "Nomor WhatsApp tidak valid (gunakan 8–16 digit angka).";
  }
  const igClean = v.instagram_handle.trim().replace(/^@+/, "");
  if (igClean && !/^[A-Za-z0-9._]{1,60}$/.test(igClean)) {
    return "Username Instagram hanya boleh huruf, angka, titik, dan garis bawah.";
  }
  return null;
}

/**
 * Computes minimal PATCH payload to prevent accidental overwrites (Anti-Silent-Reset).
 */
export function diffProfilePatch(
  initial: TenantProfileFormValues,
  next: TenantProfileFormValues,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  if (initial.business_name.trim() !== next.business_name.trim()) {
    patch.business_name = next.business_name.trim();
  }
  if (initial.timezone !== next.timezone) {
    patch.timezone = next.timezone;
  }
  if (initial.tax_enabled !== next.tax_enabled) {
    patch.tax_enabled = next.tax_enabled;
  }
  if (Number(initial.tax_rate_pct) !== Number(next.tax_rate_pct)) {
    patch.tax_rate_pct = next.tax_rate_pct.trim();
  }
  if (Number(initial.service_charge_pct) !== Number(next.service_charge_pct)) {
    patch.service_charge_pct = next.service_charge_pct.trim();
  }
  if (Number(initial.default_benchmark_margin_pct) !== Number(next.default_benchmark_margin_pct)) {
    patch.default_benchmark_margin_pct = next.default_benchmark_margin_pct.trim();
  }
  if (initial.logo_asset_id !== next.logo_asset_id) {
    if (next.logo_asset_id === null) {
      patch.clear_logo = true;
    } else {
      patch.logo_asset_id = next.logo_asset_id;
    }
  }
  if (initial.hero_banner_asset_id !== next.hero_banner_asset_id) {
    if (next.hero_banner_asset_id === null) {
      patch.clear_hero_banner = true;
    } else {
      patch.hero_banner_asset_id = next.hero_banner_asset_id;
    }
  }
  if (initial.tagline.trim() !== next.tagline.trim()) {
    patch.tagline = next.tagline.trim();
  }
  if (initial.story_html.trim() !== next.story_html.trim()) {
    patch.story_html = next.story_html.trim();
  }
  if (initial.brand_primary_color.trim().toUpperCase() !== next.brand_primary_color.trim().toUpperCase()) {
    patch.brand_primary_color = next.brand_primary_color.trim().toUpperCase();
  }
  if (initial.display_font_key !== next.display_font_key) {
    patch.display_font_key = next.display_font_key;
  }
  if (initial.whatsapp_number.trim() !== next.whatsapp_number.trim()) {
    patch.whatsapp_number = next.whatsapp_number.trim();
  }
  if (initial.instagram_handle.trim() !== next.instagram_handle.trim()) {
    patch.instagram_handle = next.instagram_handle.trim();
  }
  return patch;
}
