import { describe, expect, it } from "vitest";
import {
  canEditProfile,
  diffProfilePatch,
  labelTenantStatus,
  TIMEZONE_OPTIONS,
  toneForTenantStatus,
  validateProfileForm,
} from "../src/features/settings/profile-config";

describe("profile-config helpers", () => {
  it("exposes Indonesian and regional IANA timezones", () => {
    const vals = TIMEZONE_OPTIONS.map((t) => t.value);
    expect(vals).toContain("Asia/Jakarta");
    expect(vals).toContain("Asia/Makassar");
    expect(vals).toContain("Asia/Jayapura");
  });

  it("enforces RBAC edit guard for OWNER and ADMIN_OUTLET only", () => {
    expect(canEditProfile("OWNER")).toBe(true);
    expect(canEditProfile("ADMIN_OUTLET")).toBe(true);
    expect(canEditProfile("CASHIER")).toBe(false);
    expect(canEditProfile("KITCHEN_WAREHOUSE")).toBe(false);
    expect(canEditProfile(null)).toBe(false);
  });

  it("maps tenant statuses to Indonesian labels and tones", () => {
    expect(labelTenantStatus("ACTIVE")).toBe("Aktif");
    expect(labelTenantStatus("GRACE_PERIOD")).toBe("Masa Tenggang");
    expect(toneForTenantStatus("ACTIVE")).toBe("success");
    expect(toneForTenantStatus("SUSPENDED")).toBe("danger");
  });

  it("validates business name, timezone, tax, service charge, and storefront branding bounds", () => {
    const base = {
      business_name: "Oven Ibu Bakery",
      timezone: "Asia/Jakarta",
      tax_enabled: true,
      tax_rate_pct: "10",
      service_charge_pct: "5",
      default_benchmark_margin_pct: "36",
      logo_asset_id: null,
      hero_banner_asset_id: null,
      tagline: "Roti hangat setiap pagi.",
      story_html: "<p>Kisah kami.</p>",
      brand_primary_color: "#A95335",
      display_font_key: "FRAUNCES",
      whatsapp_number: "6281220001122",
      instagram_handle: "ovenibubakery",
    };
    expect(validateProfileForm(base)).toBeNull();
    expect(validateProfileForm({ ...base, business_name: "   " })).toMatch(/wajib diisi/);
    expect(validateProfileForm({ ...base, timezone: "Mars/Olympus" })).toMatch(/IANA/);
    expect(validateProfileForm({ ...base, tax_rate_pct: "101" })).toMatch(/0 dan 100/);
    expect(validateProfileForm({ ...base, service_charge_pct: "-1" })).toMatch(/0 dan 100/);
    expect(validateProfileForm({ ...base, default_benchmark_margin_pct: "100" })).toMatch(/0 dan < 100/);
    expect(validateProfileForm({ ...base, brand_primary_color: "red" })).toMatch(/hex/);
    expect(validateProfileForm({ ...base, whatsapp_number: "123" })).toMatch(/WhatsApp/);
    expect(validateProfileForm({ ...base, instagram_handle: "bad handle!" })).toMatch(/Instagram/);
  });

  it("computes minimal partial patch diffs including explicit clear_logo and clear_hero_banner", () => {
    const initial = {
      business_name: "Oven Ibu Bakery",
      timezone: "Asia/Jakarta",
      tax_enabled: false,
      tax_rate_pct: "0",
      service_charge_pct: "0",
      default_benchmark_margin_pct: "36",
      logo_asset_id: "asset-1",
      hero_banner_asset_id: "banner-1",
      tagline: "Tagline awal",
      story_html: "<p>Awal</p>",
      brand_primary_color: "#A95335",
      display_font_key: "FRAUNCES",
      whatsapp_number: "6281220001122",
      instagram_handle: "ovenibubakery",
    };
    expect(diffProfilePatch(initial, { ...initial })).toEqual({});
    expect(diffProfilePatch(initial, { ...initial, business_name: "Oven Ibu Baru" })).toEqual({
      business_name: "Oven Ibu Baru",
    });
    expect(diffProfilePatch(initial, { ...initial, logo_asset_id: null })).toEqual({
      clear_logo: true,
    });
    expect(diffProfilePatch(initial, { ...initial, logo_asset_id: "asset-2" })).toEqual({
      logo_asset_id: "asset-2",
    });
    expect(diffProfilePatch(initial, { ...initial, hero_banner_asset_id: null })).toEqual({
      clear_hero_banner: true,
    });
    expect(diffProfilePatch(initial, { ...initial, brand_primary_color: "#6b4423" })).toEqual({
      brand_primary_color: "#6B4423",
    });
  });
});
