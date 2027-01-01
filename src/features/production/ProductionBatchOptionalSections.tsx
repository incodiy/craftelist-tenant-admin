"use client";

import { useState } from "react";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  Plus,
  Search,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { InventoryItemPickerModal } from "@/components/InventoryItemPickerModal";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { MasterRefItem } from "@/lib/f3-api";
import type { BatchSubCandidateDto, ProductionRecipeIngContextDto } from "@/lib/f4-production-api";
import { formatCleanQty } from "./production-utils";

export interface LinkedOrderDraft {
  key: string;
  order_id: string;
  order_item_id: string;
  allocated_qty: string;
}

export interface SubDraft {
  key: string;
  group_or_sku: string;
  replacement_item_id: string;
  replacement_label?: string;
}

export interface OrderItemOption {
  orderId: string;
  orderItemId: string;
  qty: string;
  label: string;
}

const SUB_TYPE_OPTIONS = [
  { value: "", label: "Semua Bahan / Kemasan" },
  { value: "RAW_MATERIAL", label: "Bahan Baku" },
  { value: "PACKAGING", label: "Kemasan" },
];

export function ProductionBatchOptionalSections({
  auth,
  categories,
  hasRecipe,
  hasOutlet,
  ingredients,
  subRows,
  onSubRowsChange,
  orderItemOptions,
  ordersLoading,
  ordersError,
  onRetryOrders,
  linkedRows,
  onLinkedRowsChange,
  canViewCosts,
}: {
  auth: TenantAuthOptions;
  categories: MasterRefItem[];
  hasRecipe: boolean;
  hasOutlet: boolean;
  ingredients: ProductionRecipeIngContextDto[];
  subRows: SubDraft[];
  onSubRowsChange: (next: SubDraft[]) => void;
  orderItemOptions: OrderItemOption[];
  ordersLoading: boolean;
  ordersError: string | null;
  onRetryOrders: () => void;
  linkedRows: LinkedOrderDraft[];
  onLinkedRowsChange: (next: LinkedOrderDraft[]) => void;
  canViewCosts: boolean;
}) {
  const [pickerRowKey, setPickerRowKey] = useState<string | null>(null);

  const subGroupOptions = ingredients.map((ing) => {
    const key = ing.group_codes[0] ?? ing.sku_code;
    const tag = ing.group_codes.length > 0 ? `Grup M:N: ${ing.group_codes.join(", ")}` : ing.sku_code;
    return { value: key, label: `${ing.item_name} (${tag})` };
  });

  function candidatesForKey(key: string): BatchSubCandidateDto[] {
    if (!key) return [];
    const ing = ingredients.find((i) => i.sku_code === key || i.group_codes.includes(key));
    return ing?.substitution_candidates ?? [];
  }

  return (
    <>
      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Substitusi Bahan M:N (Opsional)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Ganti bahan resep khusus untuk batch ini memakai kandidat grup substitusi M:N atau cari item lewat modal katalog.
            </p>
          </div>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={!hasRecipe}
            onClick={() =>
              onSubRowsChange([
                { key: `sub-${Date.now()}-${subRows.length}`, group_or_sku: "", replacement_item_id: "" },
                ...subRows,
              ])
            }
          >
            <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Tambah Substitusi
          </ActionButton>
        </div>

        {subRows.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Tidak ada substitusi bahan. Seluruh bahan mengikuti resep standar.
          </p>
        ) : (
          <div className="space-y-2.5">
            {subRows.map((row) => {
              const cands = candidatesForKey(row.group_or_sku);
              const candOptions = cands.map((c) => ({
                value: c.item_id,
                label: `${c.item_name} (${c.sku_code}) · Stok ${formatCleanQty(c.available_qty, 2)} ${c.unit_code}${canViewCosts && c.reference_unit_cost ? ` · Ref Rp ${formatCleanQty(c.reference_unit_cost, 2)}` : ""}`,
              }));
              if (
                row.replacement_item_id &&
                !candOptions.some((o) => o.value === row.replacement_item_id)
              ) {
                candOptions.unshift({
                  value: row.replacement_item_id,
                  label: row.replacement_label ?? row.replacement_item_id,
                });
              }
              return (
                <div
                  key={row.key}
                  className="grid gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/45 p-3 md:grid-cols-[1fr_1fr_auto_auto] md:items-end"
                >
                  <CraftSelect
                    id={`${row.key}-src`}
                    label="Bahan / Grup Asal"
                    value={row.group_or_sku}
                    onChange={(val) =>
                      onSubRowsChange(
                        subRows.map((s) =>
                          s.key === row.key
                            ? { ...s, group_or_sku: val, replacement_item_id: "", replacement_label: undefined }
                            : s,
                        ),
                      )
                    }
                    placeholder="Pilih bahan asal..."
                    options={subGroupOptions}
                  />
                  <CraftSelect
                    id={`${row.key}-repl`}
                    label={cands.length > 0 ? `Kandidat M:N (${cands.length})` : "Bahan Pengganti"}
                    value={row.replacement_item_id}
                    onChange={(val) => {
                      const found = candOptions.find((o) => o.value === val);
                      onSubRowsChange(
                        subRows.map((s) =>
                          s.key === row.key
                            ? { ...s, replacement_item_id: val, replacement_label: found?.label }
                            : s,
                        ),
                      );
                    }}
                    placeholder={cands.length > 0 ? "Pilih kandidat M:N..." : "Klik cari untuk memilih..."}
                    searchable
                    emptyMessage="Tidak ada kandidat M:N. Gunakan tombol Cari."
                    options={candOptions}
                  />
                  <button
                    type="button"
                    aria-label="Cari bahan pengganti dari katalog"
                    onClick={() => setPickerRowKey(row.key)}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    Cari
                  </button>
                  <button
                    type="button"
                    aria-label="Hapus substitusi"
                    onClick={() => onSubRowsChange(subRows.filter((s) => s.key !== row.key))}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Tautan Pre-Order Cocok SKU (Opsional)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Hanya menampilkan item Pre-Order aktif yang cocok dengan output resep &amp; masih memiliki sisa kuantitas belum teralokasi.
            </p>
          </div>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={!hasOutlet || !hasRecipe}
            onClick={() =>
              onLinkedRowsChange([
                {
                  key: `lo-${Date.now()}-${linkedRows.length}`,
                  order_id: "",
                  order_item_id: "",
                  allocated_qty: "1",
                },
                ...linkedRows,
              ])
            }
          >
            <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Tautkan PO
          </ActionButton>
        </div>

        {ordersError ? <ErrorState message={ordersError} onRetry={onRetryOrders} /> : null}

        {linkedRows.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            {hasOutlet && hasRecipe
              ? "Belum ada PO tertaut. Batch akan dibuat untuk stok etalase umum."
              : "Pilih outlet & resep terlebih dahulu untuk memuat daftar Pre-Order yang cocok."}
          </p>
        ) : (
          <div className="space-y-2.5">
            {linkedRows.map((row) => (
              <div
                key={row.key}
                className="grid gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/45 p-3 md:grid-cols-[1fr_140px_auto] md:items-end"
              >
                <CraftSelect
                  id={`${row.key}-order`}
                  label="Item Pre-Order"
                  value={row.order_item_id}
                  onChange={(val) => {
                    const found = orderItemOptions.find((o) => o.orderItemId === val);
                    onLinkedRowsChange(
                      linkedRows.map((l) =>
                        l.key === row.key
                          ? {
                              ...l,
                              order_id: found?.orderId ?? "",
                              order_item_id: val,
                              allocated_qty: found?.qty ?? l.allocated_qty,
                            }
                          : l,
                      ),
                    );
                  }}
                  placeholder="Pilih item PO..."
                  searchable
                  loading={ordersLoading}
                  emptyMessage="Tidak ada PO yang cocok untuk resep & outlet ini"
                  options={orderItemOptions.map((o) => ({ value: o.orderItemId, label: o.label }))}
                />
                <div className="space-y-1.5">
                  <label htmlFor={`${row.key}-qty`} className="block text-xs font-semibold text-[var(--text)]">
                    Qty Alokasi
                  </label>
                  <FormattedNumberInput
                    id={`${row.key}-qty`}
                    value={row.allocated_qty}
                    onValueChange={(raw) =>
                      onLinkedRowsChange(
                        linkedRows.map((l) =>
                          l.key === row.key ? { ...l, allocated_qty: raw } : l,
                        ),
                      )
                    }
                    allowDecimal
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums text-[var(--text)]"
                  />
                </div>
                <button
                  type="button"
                  aria-label="Hapus tautan PO"
                  onClick={() => onLinkedRowsChange(linkedRows.filter((l) => l.key !== row.key))}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      <InventoryItemPickerModal
        open={Boolean(pickerRowKey)}
        auth={auth}
        categories={categories}
        excludeType="FINISHED_GOOD"
        typeFilterOptions={SUB_TYPE_OPTIONS}
        title="Pilih Bahan Pengganti dari Katalog"
        onClose={() => setPickerRowKey(null)}
        onSelect={(item) => {
          if (!pickerRowKey) return;
          onSubRowsChange(
            subRows.map((s) =>
              s.key === pickerRowKey
                ? {
                    ...s,
                    replacement_item_id: item.id,
                    replacement_label: `${item.name} (${item.sku_code})`,
                  }
                : s,
            ),
          );
          setPickerRowKey(null);
        }}
      />
    </>
  );
}
