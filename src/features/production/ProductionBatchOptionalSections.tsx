"use client";

import {
  ActionButton,
  CraftSelect,
  ErrorState,
  Plus,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";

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
}

export interface OrderItemOption {
  orderId: string;
  orderItemId: string;
  qty: string;
  label: string;
}

export function ProductionBatchOptionalSections({
  hasRecipe,
  hasOutlet,
  subGroupOptions,
  rawItemOptions,
  subRows,
  onSubRowsChange,
  itemsError,
  onRetryItems,
  orderItemOptions,
  ordersLoading,
  ordersError,
  onRetryOrders,
  linkedRows,
  onLinkedRowsChange,
}: {
  hasRecipe: boolean;
  hasOutlet: boolean;
  subGroupOptions: { value: string; label: string }[];
  rawItemOptions: { value: string; label: string }[];
  subRows: SubDraft[];
  onSubRowsChange: (next: SubDraft[]) => void;
  itemsError: string | null;
  onRetryItems: () => void;
  orderItemOptions: OrderItemOption[];
  ordersLoading: boolean;
  ordersError: string | null;
  onRetryOrders: () => void;
  linkedRows: LinkedOrderDraft[];
  onLinkedRowsChange: (next: LinkedOrderDraft[]) => void;
}) {
  return (
    <>
      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Substitusi Bahan (Opsional)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Ganti bahan dalam resep khusus untuk batch ini tanpa mengubah resep master.
            </p>
          </div>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={!hasRecipe}
            onClick={() =>
              onSubRowsChange([
                ...subRows,
                { key: `sub-${Date.now()}-${subRows.length}`, group_or_sku: "", replacement_item_id: "" },
              ])
            }
          >
            <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Tambah Substitusi
          </ActionButton>
        </div>

        {itemsError ? <ErrorState message={itemsError} onRetry={onRetryItems} /> : null}

        {subRows.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Tidak ada substitusi bahan. Seluruh bahan mengikuti resep standar.
          </p>
        ) : (
          <div className="space-y-2.5">
            {subRows.map((row) => (
              <div
                key={row.key}
                className="grid gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/45 p-3 md:grid-cols-[1fr_1fr_auto] md:items-end"
              >
                <CraftSelect
                  id={`${row.key}-src`}
                  label="Grup / SKU Asal"
                  value={row.group_or_sku}
                  onChange={(val) =>
                    onSubRowsChange(
                      subRows.map((s) => (s.key === row.key ? { ...s, group_or_sku: val } : s)),
                    )
                  }
                  placeholder="Pilih bahan asal..."
                  options={subGroupOptions}
                />
                <CraftSelect
                  id={`${row.key}-repl`}
                  label="Bahan Pengganti"
                  value={row.replacement_item_id}
                  onChange={(val) =>
                    onSubRowsChange(
                      subRows.map((s) =>
                        s.key === row.key ? { ...s, replacement_item_id: val } : s,
                      ),
                    )
                  }
                  placeholder="Pilih bahan pengganti..."
                  searchable
                  options={rawItemOptions}
                />
                <button
                  type="button"
                  aria-label="Hapus substitusi"
                  onClick={() => onSubRowsChange(subRows.filter((s) => s.key !== row.key))}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      <SurfaceCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Tautan Pre-Order (Opsional)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Hubungkan batch ke item PO agar modifier <em>ON_PRODUCTION</em> otomatis dipotong saat batch selesai.
            </p>
          </div>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={!hasOutlet}
            onClick={() =>
              onLinkedRowsChange([
                ...linkedRows,
                {
                  key: `lo-${Date.now()}-${linkedRows.length}`,
                  order_id: "",
                  order_item_id: "",
                  allocated_qty: "1",
                },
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
            {hasOutlet
              ? "Belum ada PO tertaut. Batch akan dibuat untuk stok etalase umum."
              : "Pilih outlet terlebih dahulu untuk memuat daftar Pre-Order yang tersedia."}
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
                  emptyMessage="Tidak ada PO aktif di outlet ini"
                  options={orderItemOptions.map((o) => ({ value: o.orderItemId, label: o.label }))}
                />
                <div className="space-y-1.5">
                  <label htmlFor={`${row.key}-qty`} className="block text-xs font-semibold text-[var(--text)]">
                    Qty Alokasi
                  </label>
                  <input
                    id={`${row.key}-qty`}
                    type="text"
                    inputMode="decimal"
                    value={row.allocated_qty}
                    onChange={(e) =>
                      onLinkedRowsChange(
                        linkedRows.map((l) =>
                          l.key === row.key ? { ...l, allocated_qty: e.target.value } : l,
                        ),
                      )
                    }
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
    </>
  );
}
