import { describe, expect, it } from "vitest";
import {
  canRunImports,
  getImportTypeMeta,
  IMPORT_TYPE_LIST,
  labelImportStatus,
  MAX_CSV_UPLOAD_BYTES,
  parseImportHubTab,
  toneForImportStatus,
  validateCsvFileClient,
} from "../src/features/import/import-config";

describe("import-config helpers", () => {
  it("exposes all 4 canonical import schemas without raw UUID columns", () => {
    expect(IMPORT_TYPE_LIST).toHaveLength(4);
    for (const item of IMPORT_TYPE_LIST) {
      expect(item.requiredColumns.length).toBeGreaterThanOrEqual(5);
      for (const col of item.requiredColumns) {
        expect(col).not.toMatch(/_id$/);
      }
    }
    expect(getImportTypeMeta("OPENING_LOTS").slug).toBe("opening-lots");
    expect(getImportTypeMeta("recipes").label).toBe("Resep & BOM");
  });

  it("maps technical import statuses to Indonesian labels and tones", () => {
    expect(labelImportStatus("PREVIEW_READY")).toBe("Menunggu Konfirmasi");
    expect(labelImportStatus("COMMITTED")).toBe("Berhasil Diimpor");
    expect(labelImportStatus("FAILED")).toBe("Gagal Validasi");
    expect(toneForImportStatus("COMMITTED", 0)).toBe("success");
    expect(toneForImportStatus("PREVIEW_READY", 0)).toBe("warning");
    expect(toneForImportStatus("PREVIEW_READY", 2)).toBe("danger");
    expect(toneForImportStatus("FAILED", 0)).toBe("danger");
  });

  it("enforces RBAC guard for OWNER and ADMIN_OUTLET only", () => {
    expect(canRunImports("OWNER")).toBe(true);
    expect(canRunImports("ADMIN_OUTLET")).toBe(true);
    expect(canRunImports("CASHIER")).toBe(false);
    expect(canRunImports("KITCHEN_WAREHOUSE")).toBe(false);
    expect(canRunImports(null)).toBe(false);
  });

  it("validates CSV file extension and size boundaries", () => {
    expect(validateCsvFileClient({ name: "bahan.csv", size: 1200 })).toBeNull();
    expect(validateCsvFileClient({ name: "bahan.xlsx", size: 1200 })).toMatch(/\.csv/);
    expect(validateCsvFileClient({ name: "kosong.csv", size: 0 })).toBe("File CSV kosong.");
    expect(
      validateCsvFileClient({ name: "besar.csv", size: MAX_CSV_UPLOAD_BYTES + 1 }),
    ).toMatch(/2 MB/);
  });

  it("parses import hub tab query parameter safely", () => {
    expect(parseImportHubTab("export")).toBe("export");
    expect(parseImportHubTab("history")).toBe("history");
    expect(parseImportHubTab("wizard")).toBe("wizard");
    expect(parseImportHubTab("unknown")).toBe("wizard");
    expect(parseImportHubTab(null)).toBe("wizard");
  });
});
