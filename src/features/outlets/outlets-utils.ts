import type {
  CreateOutletPayload,
  OutletDto,
  UpdateOutletPayload,
} from "../../lib/outlets-api";

export interface DayHoursConfig {
  enabled: boolean;
  open: string;
  close: string;
}

export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type OperatingHoursMap = Record<DayKey, DayHoursConfig>;

export const DAYS_OF_WEEK: { key: DayKey; label: string; short: string }[] = [
  { key: "mon", label: "Senin", short: "Sen" },
  { key: "tue", label: "Selasa", short: "Sel" },
  { key: "wed", label: "Rabu", short: "Rab" },
  { key: "thu", label: "Kamis", short: "Kam" },
  { key: "fri", label: "Jumat", short: "Jum" },
  { key: "sat", label: "Sabtu", short: "Sab" },
  { key: "sun", label: "Minggu", short: "Min" },
];

export interface OutletFormValues {
  code: string;
  name: string;
  address: string;
  city: string;
  district: string;
  whatsapp_number: string;
  latitude: string;
  longitude: string;
  production_source_warehouse_id: string;
  directory_opt_in: boolean;
  strict_po_material_check: boolean;
  auto_complete_walk_in_ready: boolean;
  daily_po_quota: string;
  po_quota_unlimited: boolean;
  closed_weekdays: number[];
  auto_close_national_holidays: boolean;
  po_cutoff_time: string;
  po_reservation_ttl_minutes: string;
  hours: OperatingHoursMap;
}

export function createDefaultOperatingHours(): OperatingHoursMap {
  return {
    mon: { enabled: true, open: "08:00", close: "20:00" },
    tue: { enabled: true, open: "08:00", close: "20:00" },
    wed: { enabled: true, open: "08:00", close: "20:00" },
    thu: { enabled: true, open: "08:00", close: "20:00" },
    fri: { enabled: true, open: "08:00", close: "20:00" },
    sat: { enabled: true, open: "08:00", close: "21:00" },
    sun: { enabled: false, open: "09:00", close: "18:00" },
  };
}

export function parseOperatingHours(
  raw?: Record<string, unknown> | null,
): OperatingHoursMap {
  const base = createDefaultOperatingHours();
  if (!raw || typeof raw !== "object") return base;
  for (const { key } of DAYS_OF_WEEK) {
    const entry = raw[key];
    if (entry && typeof entry === "object") {
      const rec = entry as Record<string, unknown>;
      base[key] = {
        enabled: typeof rec.enabled === "boolean" ? rec.enabled : base[key].enabled,
        open: typeof rec.open === "string" && /^\d{2}:\d{2}$/.test(rec.open) ? rec.open : base[key].open,
        close: typeof rec.close === "string" && /^\d{2}:\d{2}$/.test(rec.close) ? rec.close : base[key].close,
      };
    }
  }
  return base;
}

export function serializeOperatingHours(hours: OperatingHoursMap): Record<string, DayHoursConfig> {
  const out = {} as Record<string, DayHoursConfig>;
  for (const { key } of DAYS_OF_WEEK) {
    out[key] = {
      enabled: hours[key].enabled,
      open: hours[key].open,
      close: hours[key].close,
    };
  }
  return out;
}

export function formatOperatingSummary(raw?: Record<string, unknown> | null): string {
  if (!raw || typeof raw !== "object") return "Belum diatur";
  const parsed = parseOperatingHours(raw);
  const openDays = DAYS_OF_WEEK.filter((d) => parsed[d.key].enabled);
  if (openDays.length === 0) return "Semua hari tutup";
  const first = parsed[openDays[0].key];
  return `${openDays.length} hari aktif (${first.open}–${first.close})`;
}

export function formatCoords(lat?: string | null, lng?: string | null): string | null {
  if (!lat || !lng) return null;
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;
  return `${nLat.toFixed(6)}, ${nLng.toFixed(6)}`;
}

export function buildGoogleMapsUrl(lat?: string | null, lng?: string | null): string | null {
  if (!lat || !lng) return null;
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;
  return `https://www.google.com/maps?q=${nLat},${nLng}`;
}

export function canManageOutlets(role: string | null | undefined): boolean {
  const normalized = (role ?? "").trim().toUpperCase();
  return normalized === "OWNER" || normalized === "ADMIN_OUTLET" || normalized === "ADMIN";
}

export function getOutletDeleteBlockReason(outlet: Pick<OutletDto, "open_shift_count" | "active_order_count">): string | null {
  if (outlet.open_shift_count > 0) {
    return `Tidak bisa dihapus: ${outlet.open_shift_count} shift kasir masih OPEN.`;
  }
  if (outlet.active_order_count > 0) {
    return `Tidak bisa dihapus: ${outlet.active_order_count} pesanan/PO masih aktif.`;
  }
  return null;
}

export function validateOutletForm(v: OutletFormValues): string | null {
  if (!v.code.trim()) return "Kode outlet wajib diisi.";
  if (v.code.trim().length > 40) return "Kode outlet maksimal 40 karakter.";
  if (!v.name.trim()) return "Nama outlet wajib diisi.";
  if (v.name.trim().length > 160) return "Nama outlet maksimal 160 karakter.";
  const hasLat = v.latitude.trim().length > 0;
  const hasLng = v.longitude.trim().length > 0;
  if (hasLat !== hasLng) return "Latitude dan Longitude wajib diisi berpasangan.";
  if (hasLat && hasLng) {
    const la = Number(v.latitude);
    const lo = Number(v.longitude);
    if (!Number.isFinite(la) || la < -90 || la > 90) {
      return "Latitude harus berada di rentang -90 hingga 90.";
    }
    if (!Number.isFinite(lo) || lo < -180 || lo > 180) {
      return "Longitude harus berada di rentang -180 hingga 180.";
    }
  }
  const quota = Number(v.daily_po_quota || "0");
  if (!Number.isInteger(quota) || quota < 0) {
    return "Kuota PO harian harus bilangan bulat 0 atau lebih.";
  }
  const ttl = Number(v.po_reservation_ttl_minutes || "45");
  if (!Number.isInteger(ttl) || ttl < 15 || ttl > 1440) {
    return "TTL reservasi PO harus antara 15 hingga 1440 menit.";
  }
  if (v.po_cutoff_time.trim() && !/^\d{2}:\d{2}$/.test(v.po_cutoff_time.trim())) {
    return "Format jam cut-off PO wajib JJ:MM (contoh 15:00).";
  }
  const waDigits = v.whatsapp_number.replace(/[^\d]/g, "");
  if (v.whatsapp_number.trim() && (waDigits.length < 8 || waDigits.length > 16)) {
    return "Nomor WhatsApp outlet tidak valid (gunakan 8–16 digit angka).";
  }
  return null;
}

export function buildCreateOutletPayload(v: OutletFormValues): CreateOutletPayload {
  const lat = v.latitude.trim();
  const lng = v.longitude.trim();
  return {
    code: v.code.trim(),
    name: v.name.trim(),
    address: v.address.trim(),
    city: v.city.trim(),
    district: v.district.trim() || null,
    whatsapp_number: v.whatsapp_number.trim() || null,
    latitude: lat || null,
    longitude: lng || null,
    operating_hours_json: serializeOperatingHours(v.hours),
    directory_opt_in: v.directory_opt_in,
    production_source_warehouse_id: v.production_source_warehouse_id || null,
    strict_po_material_check: v.strict_po_material_check,
    auto_complete_walk_in_ready: v.auto_complete_walk_in_ready,
    daily_po_quota: Number(v.daily_po_quota || "0"),
    po_quota_unlimited: v.po_quota_unlimited,
    closed_weekdays: v.closed_weekdays,
    auto_close_national_holidays: v.auto_close_national_holidays,
    po_cutoff_time: v.po_cutoff_time.trim() || null,
    po_reservation_ttl_minutes: Number(v.po_reservation_ttl_minutes || "45"),
  };
}

/**
 * Builds a strict partial PATCH payload (Anti-Silent-Reset): only modified fields
 * are sent, and nullable clears use explicit clear_* flags.
 */
export function buildPartialOutletPatch(
  initial: OutletDto,
  next: OutletFormValues,
): UpdateOutletPayload {
  const patch: UpdateOutletPayload = {};
  const code = next.code.trim();
  const name = next.name.trim();
  const addr = next.address.trim();
  const city = next.city.trim();
  const dist = next.district.trim();
  const lat = next.latitude.trim();
  const lng = next.longitude.trim();
  const wh = next.production_source_warehouse_id.trim();
  const cutoff = next.po_cutoff_time.trim();
  const quota = Number(next.daily_po_quota || "0");
  const ttl = Number(next.po_reservation_ttl_minutes || "45");

  if (code !== initial.code) patch.code = code;
  if (name !== initial.name) patch.name = name;
  if (addr !== initial.address) patch.address = addr;
  if (city !== initial.city) patch.city = city;
  if (dist !== (initial.district ?? "")) patch.district = dist;
  const wa = next.whatsapp_number.trim();
  if (wa !== (initial.whatsapp_number ?? "")) patch.whatsapp_number = wa;

  const initLat = initial.latitude ?? "";
  const initLng = initial.longitude ?? "";
  if (lat !== initLat || lng !== initLng) {
    if (!lat && !lng) {
      patch.clear_coordinates = true;
    } else {
      patch.latitude = lat;
      patch.longitude = lng;
    }
  }

  const initWh = initial.production_source_warehouse_id ?? "";
  if (wh !== initWh) {
    if (!wh) patch.clear_warehouse = true;
    else patch.production_source_warehouse_id = wh;
  }

  const initCutoff = initial.po_cutoff_time ?? "";
  if (cutoff !== initCutoff) {
    if (!cutoff) patch.clear_cutoff_time = true;
    else patch.po_cutoff_time = cutoff;
  }

  if (next.directory_opt_in !== initial.directory_opt_in) {
    patch.directory_opt_in = next.directory_opt_in;
  }
  if (next.strict_po_material_check !== initial.strict_po_material_check) {
    patch.strict_po_material_check = next.strict_po_material_check;
  }
  if (next.auto_complete_walk_in_ready !== Boolean(initial.auto_complete_walk_in_ready)) {
    patch.auto_complete_walk_in_ready = next.auto_complete_walk_in_ready;
  }
  if (quota !== initial.daily_po_quota) patch.daily_po_quota = quota;
  if (next.po_quota_unlimited !== Boolean(initial.po_quota_unlimited)) {
    patch.po_quota_unlimited = next.po_quota_unlimited;
  }
  if (
    JSON.stringify([...next.closed_weekdays].sort((a, b) => a - b)) !==
    JSON.stringify([...(initial.closed_weekdays ?? [])].sort((a, b) => a - b))
  ) {
    patch.closed_weekdays = next.closed_weekdays;
  }
  if (next.auto_close_national_holidays !== Boolean(initial.auto_close_national_holidays)) {
    patch.auto_close_national_holidays = next.auto_close_national_holidays;
  }
  if (ttl !== initial.po_reservation_ttl_minutes) patch.po_reservation_ttl_minutes = ttl;

  const nextHoursJson = serializeOperatingHours(next.hours);
  if (JSON.stringify(nextHoursJson) !== JSON.stringify(initial.operating_hours_json ?? null)) {
    patch.operating_hours_json = nextHoursJson;
  }

  return patch;
}

export function outletToFormValues(outlet: OutletDto): OutletFormValues {
  return {
    code: outlet.code,
    name: outlet.name,
    address: outlet.address,
    city: outlet.city,
    district: outlet.district ?? "",
    whatsapp_number: outlet.whatsapp_number ?? "",
    latitude: outlet.latitude ?? "",
    longitude: outlet.longitude ?? "",
    production_source_warehouse_id: outlet.production_source_warehouse_id ?? "",
    directory_opt_in: outlet.directory_opt_in,
    strict_po_material_check: outlet.strict_po_material_check,
    auto_complete_walk_in_ready: Boolean(outlet.auto_complete_walk_in_ready),
    daily_po_quota: String(outlet.daily_po_quota),
    po_quota_unlimited: Boolean(outlet.po_quota_unlimited),
    closed_weekdays: outlet.closed_weekdays ?? [],
    auto_close_national_holidays: Boolean(outlet.auto_close_national_holidays),
    po_cutoff_time: outlet.po_cutoff_time ?? "",
    po_reservation_ttl_minutes: String(outlet.po_reservation_ttl_minutes),
    hours: parseOperatingHours(outlet.operating_hours_json),
  };
}

export function createEmptyOutletFormValues(): OutletFormValues {
  return {
    code: "",
    name: "",
    address: "",
    city: "",
    district: "",
    whatsapp_number: "",
    latitude: "",
    longitude: "",
    production_source_warehouse_id: "",
    directory_opt_in: false,
    strict_po_material_check: false,
    auto_complete_walk_in_ready: false,
    daily_po_quota: "40",
    po_quota_unlimited: false,
    closed_weekdays: [],
    auto_close_national_holidays: false,
    po_cutoff_time: "",
    po_reservation_ttl_minutes: "45",
    hours: createDefaultOperatingHours(),
  };
}

export function getOutletQuotaLabel(active: number, max: number): string {
  if (max <= 0 || max >= 999) return `${active} / Tanpa Batas`;
  return `${active} / ${max}`;
}
