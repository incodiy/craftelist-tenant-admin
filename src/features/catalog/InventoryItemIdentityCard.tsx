"use client";

import {
  AlertTriangle,
  CheckCircle2,
  CraftSelect,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { InventoryItemType, MasterRefItem } from "@/lib/inventory-items-api";
import { formatFriendlyUnitLabel } from "@/lib/number-format";
import type { SubstitutionGroupDto } from "@/lib/product-studio-api";
import { sanitizeDecimalInput, zeroSelectInputProps } from "@/features/plans/plan-helpers";
import { ITEM_TYPE_OPTIONS, suggestInventorySku } from "./catalog-utils";
import {
  ItemSubstitutionGroupsField,
  type ItemSubGroupMembershipRow,
} from "./ItemSubstitutionGroupsField";

export interface SkuAvailabilityState {
  state: "idle" | "checking" | "ok" | "taken";
  text?: string;
}

interface InventoryItemIdentityCardProps {
  auth: TenantAuthOptions;
  itemId?: string;
  sku: string;
  name: string;
  itemType: InventoryItemType;
  categoryId: string;
  unitId: string;
  unitCode: string;
  isGramUnit: boolean;
  gramsPerUnit: string;
  prefSupplierId: string;
  skuStatus: SkuAvailabilityState;
  categories: MasterRefItem[];
  units: MasterRefItem[];
  suppliers: ReadonlyArray<{ id: string; name?: unknown }>;
  substitutionGroups: SubstitutionGroupDto[];
  subRows: ItemSubGroupMembershipRow[];
  onChangeSku: (v: string) => void;
  onChangeName: (v: string) => void;
  onChangeItemType: (v: InventoryItemType) => void;
  onChangeCategoryId: (v: string) => void;
  onChangeUnitId: (v: string) => void;
  onChangePrefSupplierId: (v: string) => void;
  onChangeGramsPerUnit: (v: string) => void;
  onChangeSubRows: (next: ItemSubGroupMembershipRow[]) => void;
}

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums";

export function InventoryItemIdentityCard({
  auth,
  itemId,
  sku,
  name,
  itemType,
  categoryId,
  unitId,
  unitCode,
  isGramUnit,
  gramsPerUnit,
  prefSupplierId,
  skuStatus,
  categories,
  units,
  suppliers,
  substitutionGroups,
  subRows,
  onChangeSku,
  onChangeName,
  onChangeItemType,
  onChangeCategoryId,
  onChangeUnitId,
  onChangePrefSupplierId,
  onChangeGramsPerUnit,
  onChangeSubRows,
}: InventoryItemIdentityCardProps) {
  return (
    <SurfaceCard className="space-y-4">
      <h2 className="text-sm font-bold text-[var(--text)]">1. Identitas Item &amp; Substitusi</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--text)]">Kode SKU *</label>
          <div className="flex gap-1.5">
            <input
              value={sku}
              onChange={(e) => onChangeSku(e.target.value)}
              placeholder="Contoh: BHN-01"
              required
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm"
            />
            <button
              type="button"
              onClick={() => onChangeSku(suggestInventorySku(itemType, name))}
              className="min-h-10 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold hover:border-[var(--primary)]"
            >
              Generate
            </button>
          </div>
          {skuStatus.state === "ok" ? (
            <p className="inline-flex items-center gap-1 text-[11px] text-[var(--success-fg)]">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {skuStatus.text}
            </p>
          ) : skuStatus.state === "taken" ? (
            <p className="inline-flex items-center gap-1 text-[11px] text-[var(--danger-fg)]">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              {skuStatus.text}
            </p>
          ) : skuStatus.state === "checking" ? (
            <p className="text-[11px] text-[var(--text-muted)]">Memeriksa keunikan SKU...</p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--text)]">Nama Item *</label>
          <input
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="Contoh: DCC (Colatta)"
            required
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          />
        </div>
        <CraftSelect
          id="inv-item-type"
          label="Jenis Item"
          value={itemType}
          onChange={(v) => onChangeItemType(v as InventoryItemType)}
          options={[...ITEM_TYPE_OPTIONS]}
        />
        <CraftSelect
          id="inv-item-cat"
          label="Kategori"
          value={categoryId}
          onChange={onChangeCategoryId}
          placeholder="Pilih kategori"
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
        />
        <CraftSelect
          id="inv-item-unit"
          label="Satuan Dasar"
          value={unitId}
          onChange={onChangeUnitId}
          placeholder="Pilih satuan"
          options={units.map((u) => ({ value: u.id, label: formatFriendlyUnitLabel(u.code, u.name) }))}
        />
        <CraftSelect
          id="inv-item-pref-sup"
          label="Pemasok Utama (opsional)"
          value={prefSupplierId}
          onChange={onChangePrefSupplierId}
          placeholder="Tidak ditentukan"
          options={[
            { value: "", label: "Tidak ditentukan" },
            ...suppliers.map((s) => ({ value: s.id, label: String(s.name ?? "") })),
          ]}
        />
        {!isGramUnit ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-semibold text-[var(--text)]">
              Berat Gram per 1 {unitCode} (opsional)
            </label>
            <input
              inputMode="decimal"
              value={gramsPerUnit}
              {...zeroSelectInputProps}
              onChange={(e) => onChangeGramsPerUnit(sanitizeDecimalInput(e.target.value))}
              placeholder="Mis. 50 (butir telur) atau 1000 (kg)"
              className={NUM_INPUT}
            />
          </div>
        ) : null}
        <ItemSubstitutionGroupsField
          auth={auth}
          currentItemId={itemId}
          groups={substitutionGroups}
          rows={subRows}
          onChangeRows={onChangeSubRows}
        />
      </div>
    </SurfaceCard>
  );
}
