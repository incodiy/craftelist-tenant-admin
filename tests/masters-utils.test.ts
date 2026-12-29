import { describe, expect, it } from "vitest";
import {
  canManageMasters,
  diffMasterPatch,
  formatDecimalTrimmed,
  formatRupiahInt,
  getMasterTabMeta,
  isMasterSlug,
  labelEnumValue,
  MASTER_TAB_LIST,
  validateLightMaster,
} from "../src/features/masters/masters-config";

describe("masters-config helpers", () => {
  it("lists all 12 dynamic master entities with dedicated form flags", () => {
    expect(MASTER_TAB_LIST).toHaveLength(12);
    expect(getMasterTabMeta("suppliers").dedicatedForm).toBe(true);
    expect(getMasterTabMeta("payment-methods").dedicatedForm).toBe(true);
    expect(getMasterTabMeta("warehouses").dedicatedForm).toBeUndefined();
    expect(isMasterSlug("units")).toBe(true);
    expect(isMasterSlug("couriers")).toBe(true);
    expect(isMasterSlug("substitution-groups")).toBe(true);
    expect(isMasterSlug("unknown-slug")).toBe(false);
    expect(getMasterTabMeta("delivery-zones").label).toBe("Zona Kirim");
    expect(getMasterTabMeta("couriers").label).toBe("Kurir & Pengiriman");
    expect(getMasterTabMeta("substitution-groups").label).toBe("Grup Substitusi");
  });

  it("maps raw technical enum values to Indonesian labels", () => {
    expect(labelEnumValue("PRODUCT")).toBe("Produk Jadi");
    expect(labelEnumValue("INVENTORY")).toBe("Bahan & Kemasan");
    expect(labelEnumValue("BOTH")).toBe("Keduanya");
    expect(labelEnumValue("MASS")).toBe("Berat");
    expect(labelEnumValue("STATIC_QRIS")).toBe("QRIS Statis");
    expect(labelEnumValue("MANUAL_TRANSFER")).toBe("Transfer Manual");
    expect(labelEnumValue("BISNIS")).toBe("Bisnis");
    expect(labelEnumValue("PRIBADI")).toBe("Pribadi");
    expect(labelEnumValue("INTERNAL")).toBe("Kurir Internal");
    expect(labelEnumValue("INSTANT_APP")).toBe("Instan");
    expect(labelEnumValue("EXPEDITION")).toBe("Ekspedisi");
    expect(labelEnumValue("")).toBe("—");
    expect(labelEnumValue(null)).toBe("—");
  });

  it("enforces RBAC management guard for OWNER and ADMIN_OUTLET only", () => {
    expect(canManageMasters("OWNER")).toBe(true);
    expect(canManageMasters("ADMIN_OUTLET")).toBe(true);
    expect(canManageMasters("admin")).toBe(true);
    expect(canManageMasters("CASHIER")).toBe(false);
    expect(canManageMasters("KITCHEN_WAREHOUSE")).toBe(false);
    expect(canManageMasters("CUSTOMER")).toBe(false);
    expect(canManageMasters(null)).toBe(false);
  });

  it("formats decimals and rupiah values accurately", () => {
    expect(formatDecimalTrimmed("1000.000000")).toBe("1.000");
    expect(formatDecimalTrimmed("2.500000")).toBe("2,5");
    expect(formatDecimalTrimmed("not-a-num")).toBe("not-a-num");
    expect(formatRupiahInt("15000.0000")).toBe("Rp 15.000");
    expect(formatRupiahInt("bad")).toBe("Rp 0");
  });

  it("computes minimal partial patch diffs for anti-silent-reset", () => {
    const initial = {
      code: "GR",
      name: "Gram",
      is_base_unit: true,
      sort_order: 10,
      parent_id: null,
    };
    const next = {
      code: "GR",
      name: "Gram Baku",
      is_base_unit: true,
      sort_order: 10,
      parent_id: undefined,
    };
    expect(diffMasterPatch(initial, next)).toEqual({ name: "Gram Baku" });
    expect(diffMasterPatch(initial, { ...initial })).toEqual({});
  });

  it("validates happy and sad paths across all 8 light masters", () => {
    expect(validateLightMaster("warehouses", { code: "GDG-1", name: "Utama" })).toBeNull();
    expect(validateLightMaster("warehouses", { code: "", name: "Utama" })).toBe("Kode wajib diisi.");
    expect(validateLightMaster("warehouses", { code: "GDG-1", name: " " })).toBe("Nama wajib diisi.");

    expect(
      validateLightMaster("storage-locations", { warehouse_id: "w-1", code: "RAK-A", name: "Rak A" }),
    ).toBeNull();
    expect(
      validateLightMaster("storage-locations", { warehouse_id: "", code: "RAK-A", name: "Rak A" }),
    ).toBe("Pilih gudang terlebih dahulu.");

    expect(
      validateLightMaster("categories", { name: "Roti", category_scope: "PRODUCT" }),
    ).toBeNull();
    expect(validateLightMaster("categories", { name: "Roti", category_scope: "" })).toBe(
      "Pilih cakupan kategori.",
    );

    expect(
      validateLightMaster("units", { code: "GR", name: "Gram", dimension: "MASS" }),
    ).toBeNull();
    expect(validateLightMaster("units", { code: "GR", name: "Gram", dimension: "" })).toBe(
      "Pilih dimensi satuan.",
    );

    expect(
      validateLightMaster("waste-reasons", { code: "GOSONG", name: "Gosong" }),
    ).toBeNull();
    expect(
      validateLightMaster("expense-categories", {
        code: "LISTRIK",
        name: "Listrik",
        default_allocation: "BISNIS",
      }),
    ).toBeNull();
    expect(
      validateLightMaster("expense-categories", {
        code: "LISTRIK",
        name: "Listrik",
        default_allocation: "",
      }),
    ).toBe("Pilih alokasi default.");

    expect(
      validateLightMaster("unit-conversions", {
        from_unit_id: "u1",
        to_unit_id: "u2",
        factor: "1000",
      }),
    ).toBeNull();
    expect(
      validateLightMaster("unit-conversions", {
        from_unit_id: "u1",
        to_unit_id: "u1",
        factor: "1",
      }),
    ).toBe("Satuan asal dan tujuan tidak boleh sama.");
    expect(
      validateLightMaster("unit-conversions", {
        from_unit_id: "u1",
        to_unit_id: "u2",
        factor: "0",
      }),
    ).toBe("Faktor konversi harus lebih dari 0.");

    expect(
      validateLightMaster("delivery-zones", {
        outlet_id: "o1",
        name: "Ring 1",
        flat_fee: "10000",
        max_distance_km: "5",
      }),
    ).toBeNull();
    expect(
      validateLightMaster("delivery-zones", {
        outlet_id: "o1",
        name: "Ring 1",
        flat_fee: "-1",
      }),
    ).toBe("Ongkir flat tidak boleh negatif.");
    expect(
      validateLightMaster("delivery-zones", {
        outlet_id: "o1",
        name: "Ring 1",
        flat_fee: "10000",
        max_distance_km: "-2",
      }),
    ).toBe("Jarak maksimum tidak boleh negatif.");

    expect(
      validateLightMaster("couriers", {
        code: "KUR-1",
        name: "Kurir Internal",
        courier_kind: "INTERNAL",
        default_fee: "12000",
        estimated_minutes: 30,
      }),
    ).toBeNull();
    expect(
      validateLightMaster("couriers", {
        code: "",
        name: "Kurir Internal",
        courier_kind: "INTERNAL",
      }),
    ).toBe("Kode kurir wajib diisi.");
    expect(
      validateLightMaster("substitution-groups", { code: "KEJU", name: "Keju" }),
    ).toBeNull();
    expect(
      validateLightMaster("substitution-groups", { code: "", name: "Keju" }),
    ).toBe("Kode grup wajib diisi.");
    expect(
      validateLightMaster("couriers", {
        code: "KUR-1",
        name: "Kurir Internal",
        courier_kind: "INTERNAL",
        default_fee: "-1",
      }),
    ).toBe("Tarif default tidak boleh negatif.");
  });
});
