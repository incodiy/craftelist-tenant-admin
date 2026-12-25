import { describe, expect, it } from "vitest";
import {
  buildCreateOutletPayload,
  buildGoogleMapsUrl,
  buildPartialOutletPatch,
  canManageOutlets,
  createEmptyOutletFormValues,
  formatCoords,
  formatOperatingSummary,
  getOutletDeleteBlockReason,
  getOutletQuotaLabel,
  outletToFormValues,
  validateOutletForm,
} from "../src/features/outlets/outlets-utils";
import type { OutletDto } from "../src/lib/outlets-api";

const SAMPLE_OUTLET: OutletDto = {
  id: "01940000-0000-7000-8000-000000000001",
  tenant_id: "01940000-0000-7000-8000-000000000002",
  code: "OUT-BDG-01",
  name: "Outlet Pusat Bandung",
  address: "Jl. Martadinata No. 48",
  city: "Bandung",
  district: "Bandung Wetan",
  latitude: "-6.9059770",
  longitude: "107.6131440",
  is_open: true,
  operating_hours_json: {
    mon: { enabled: true, open: "08:00", close: "20:00" },
    tue: { enabled: true, open: "08:00", close: "20:00" },
    wed: { enabled: true, open: "08:00", close: "20:00" },
    thu: { enabled: true, open: "08:00", close: "20:00" },
    fri: { enabled: true, open: "08:00", close: "20:00" },
    sat: { enabled: true, open: "08:00", close: "21:00" },
    sun: { enabled: false, open: "09:00", close: "18:00" },
  },
  directory_opt_in: false,
  production_source_warehouse_id: "wh-1",
  production_source_warehouse_name: "Gudang Utama",
  strict_po_material_check: true,
  daily_po_quota: 40,
  po_cutoff_time: "15:00",
  po_reservation_ttl_minutes: 45,
  qr_token: "qr-abc",
  warehouse_count: 1,
  staff_count: 3,
  delivery_zone_count: 2,
  open_shift_count: 0,
  active_order_count: 0,
  created_at: "2026-12-20T00:00:00Z",
  updated_at: "2026-12-21T00:00:00Z",
};

describe("outlets-utils", () => {
  it("validates happy path and rejects unpaired/out-of-range coordinates & invalid PO rules", () => {
    const valid = outletToFormValues(SAMPLE_OUTLET);
    expect(validateOutletForm(valid)).toBeNull();

    const empty = createEmptyOutletFormValues();
    expect(validateOutletForm(empty)).toMatch(/Kode outlet/);

    expect(
      validateOutletForm({ ...valid, latitude: "-6.9", longitude: "" }),
    ).toMatch(/berpasangan/);
    expect(
      validateOutletForm({ ...valid, latitude: "99", longitude: "107.6" }),
    ).toMatch(/Latitude/);
    expect(
      validateOutletForm({ ...valid, po_reservation_ttl_minutes: "5" }),
    ).toMatch(/TTL/);
    expect(
      validateOutletForm({ ...valid, po_cutoff_time: "2599" }),
    ).toMatch(/JJ:MM/);
  });

  it("builds strict partial PATCH payload without resetting untouched GPS or PO fields", () => {
    const unchanged = outletToFormValues(SAMPLE_OUTLET);
    expect(buildPartialOutletPatch(SAMPLE_OUTLET, unchanged)).toEqual({});

    const renamed = { ...unchanged, name: "Outlet Pusat Baru" };
    expect(buildPartialOutletPatch(SAMPLE_OUTLET, renamed)).toEqual({
      name: "Outlet Pusat Baru",
    });

    const cleared = {
      ...unchanged,
      latitude: "",
      longitude: "",
      production_source_warehouse_id: "",
      po_cutoff_time: "",
    };
    expect(buildPartialOutletPatch(SAMPLE_OUTLET, cleared)).toEqual({
      clear_coordinates: true,
      clear_warehouse: true,
      clear_cutoff_time: true,
    });
  });

  it("builds create payload cleanly with operating hours and nulls for empty optional fields", () => {
    const form = createEmptyOutletFormValues();
    form.code = " OUT-NEW ";
    form.name = " Cabang Baru ";
    const payload = buildCreateOutletPayload(form);
    expect(payload.code).toBe("OUT-NEW");
    expect(payload.name).toBe("Cabang Baru");
    expect(payload.latitude).toBeNull();
    expect(payload.po_cutoff_time).toBeNull();
    expect(payload.production_source_warehouse_id).toBeNull();
    expect(payload.directory_opt_in).toBe(false);
  });

  it("formats coords, Google Maps URL, operating summary, and quota labels", () => {
    expect(formatCoords("-6.9059770", "107.6131440")).toBe("-6.905977, 107.613144");
    expect(formatCoords(null, "107.6")).toBeNull();
    expect(buildGoogleMapsUrl("-6.9", "107.6")).toBe("https://www.google.com/maps?q=-6.9,107.6");
    expect(formatOperatingSummary(SAMPLE_OUTLET.operating_hours_json)).toBe("6 hari aktif (08:00–20:00)");
    expect(formatOperatingSummary(null)).toBe("Belum diatur");
    expect(getOutletQuotaLabel(2, 999)).toBe("2 / Tanpa Batas");
    expect(getOutletQuotaLabel(1, 2)).toBe("1 / 2");
  });

  it("guards roles and delete safety reasons", () => {
    expect(canManageOutlets("OWNER")).toBe(true);
    expect(canManageOutlets("ADMIN_OUTLET")).toBe(true);
    expect(canManageOutlets("CASHIER")).toBe(false);
    expect(canManageOutlets("KITCHEN_WAREHOUSE")).toBe(false);

    expect(getOutletDeleteBlockReason({ open_shift_count: 1, active_order_count: 0 })).toMatch(/shift/i);
    expect(getOutletDeleteBlockReason({ open_shift_count: 0, active_order_count: 2 })).toMatch(/pesanan/i);
    expect(getOutletDeleteBlockReason({ open_shift_count: 0, active_order_count: 0 })).toBeNull();
  });
});
