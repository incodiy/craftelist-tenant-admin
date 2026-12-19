import { describe, expect, it } from "vitest";
import {
  canCommitImport,
  DYNAMIC_MASTER_ENTITIES,
  TENANT_ROLE_LABELS,
} from "../src/lib/f1-registry";

describe("Task 5a (F1) tenant-admin registry & guards", () => {
  it("registers all 10 canonical Dynamic Master Entities with API endpoints", () => {
    expect(DYNAMIC_MASTER_ENTITIES).toHaveLength(10);
    for (const item of DYNAMIC_MASTER_ENTITIES) {
      expect(item.endpoint.startsWith("/masters/")).toBe(true);
      expect(item.label.length).toBeGreaterThan(0);
    }
  });

  it("defines all 6 canonical RBAC roles", () => {
    expect(Object.keys(TENANT_ROLE_LABELS)).toEqual([
      "OWNER",
      "ADMIN",
      "CASHIER",
      "KITCHEN",
      "FINANCE",
      "VIEWER",
    ]);
  });

  it("enforces PREVIEW_READY with 0 errors before import commit", () => {
    expect(canCommitImport("PREVIEW_READY", 0)).toBe(true);
    expect(canCommitImport("PREVIEW_READY", 1)).toBe(false);
    expect(canCommitImport("COMMITTED", 0)).toBe(false);
    expect(canCommitImport("IDLE", 0)).toBe(false);
  });
});
