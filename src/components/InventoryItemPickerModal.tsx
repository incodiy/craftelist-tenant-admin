"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  ErrorState,
  ItemThumbnail,
  Search,
  StatusBadge,
  SurfaceCard,
  X,
  type StatusTone,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  listInventoryItemsPage,
  type InventoryItemDto,
  type InventoryItemType,
  type MasterRefItem,
} from "@/lib/f3-api";
import { formatUnitCostRp } from "@/lib/number-format";

type PickerRow = InventoryItemDto & Record<string, unknown>;

const ITEM_TYPE_BADGE: Record<InventoryItemType, { label: string; tone: StatusTone }> = {
  RAW_MATERIAL: { label: "Bahan Baku", tone: "info" },
  PACKAGING: { label: "Kemasan", tone: "neutral" },
  SUB_RECIPE: { label: "Sub-Resep", tone: "warning" },
  FINISHED_GOOD: { label: "Produk Jadi", tone: "success" },
};

const TYPE_FILTER_OPTIONS = [
  { value: "", label: "Semua Jenis (Non Produk Jadi)" },
  { value: "RAW_MATERIAL", label: "Bahan Baku" },
  { value: "PACKAGING", label: "Kemasan" },
  { value: "SUB_RECIPE", label: "Sub-Resep" },
];

export interface InventoryItemPickerModalProps {
  open: boolean;
  auth: TenantAuthOptions;
  categories: MasterRefItem[];
  disabledIds?: Set<string>;
  excludeType?: InventoryItemType | "";
  typeFilterOptions?: ReadonlyArray<{ value: string; label: string }>;
  defaultItemType?: InventoryItemType | "";
  title?: string;
  onClose: () => void;
  onSelect: (item: InventoryItemDto) => void;
}

/**
 * Reusable server-paginated table modal (`CraftTable`) for picking an inventory item
 * safely even when a tenant owns thousands of SKUs.
 */
export function InventoryItemPickerModal({
  open,
  auth,
  categories,
  disabledIds,
  excludeType = "FINISHED_GOOD",
  typeFilterOptions = TYPE_FILTER_OPTIONS,
  defaultItemType = "",
  title = "Pilih Bahan, Kemasan atau Sub-Resep",
  onClose,
  onSelect,
}: InventoryItemPickerModalProps) {
  const [rawSearch, setRawSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [itemType, setItemType] = useState<InventoryItemType | "">(defaultItemType);
  const [categoryId, setCategoryId] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setRawSearch("");
      setDebouncedSearch("");
      setItemType(defaultItemType);
      setCategoryId("");
      setFetchError(null);
      return;
    }
    const focusTimer = window.setTimeout(() => searchRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, defaultItemType]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setDebouncedSearch(rawSearch.trim()), 250);
    return () => window.clearTimeout(t);
  }, [rawSearch, open]);

  const categoryOptions = useMemo(
    () => [
      { value: "", label: "Semua Kategori" },
      ...categories.map((c) => ({ value: c.id, label: c.name })),
    ],
    [categories],
  );

  const handlePick = useCallback(
    (item: InventoryItemDto) => {
      if (disabledIds?.has(item.id)) return;
      onSelect(item);
      onClose();
    },
    [disabledIds, onSelect, onClose],
  );

  const fetcher = useCallback(
    async (params: { page: number; pageSize: number }) => {
      setFetchError(null);
      try {
        const res = await listInventoryItemsPage(auth, {
          page: params.page,
          perPage: params.pageSize,
          itemType,
          excludeType: itemType || !excludeType ? undefined : excludeType,
          categoryId: categoryId || undefined,
          search: debouncedSearch || undefined,
        });
        const total = res.meta?.total ?? res.data.length;
        return {
          data: res.data as PickerRow[],
          total,
          totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Gagal memuat daftar bahan dari server.";
        setFetchError(msg);
        throw err;
      }
    },
    [auth, itemType, excludeType, categoryId, debouncedSearch],
  );

  if (!open) return null;

  const queryScopeKey = `${auth.tenantId ?? ""}:${itemType}:${categoryId}:${debouncedSearch}:${pageSize}:${retryTick}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-picker-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <SurfaceCard className="flex max-h-[90vh] w-full max-w-5xl flex-col gap-3.5 overflow-hidden p-4 shadow-2xl sm:p-5">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)]/70 pb-3">
          <div className="min-w-0">
            <h2 id="item-picker-modal-title" className="text-base font-bold text-[var(--text)]">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Pencarian dan paginasi berjalan langsung di server sehingga tetap cepat walau katalog berisi ribuan SKU.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pemilih bahan"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_210px_210px]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              value={rawSearch}
              onChange={(e) => setRawSearch(e.target.value)}
              placeholder="Cari SKU atau nama bahan..."
              aria-label="Cari SKU atau nama bahan"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-3 pl-9 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
            />
          </div>
          <CraftSelect
            value={itemType}
            onChange={(v) => setItemType(v as InventoryItemType | "")}
            placeholder="Jenis item"
            options={[...typeFilterOptions]}
          />
          <CraftSelect
            value={categoryId}
            onChange={setCategoryId}
            placeholder="Semua Kategori"
            options={categoryOptions}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          {fetchError ? (
            <ErrorState message={fetchError} onRetry={() => setRetryTick((t) => t + 1)} />
          ) : (
            <CraftTable<PickerRow>
              key={queryScopeKey}
              variant="embedded"
              hideToolbar
              tier="enterprise"
              language="id"
              fetcher={fetcher}
              pageSize={pageSize}
              pageSizeOptions={[10, 25, 50]}
              onPageSizeChange={setPageSize}
              enableBulkSelect={false}
              enableGrouping={false}
              enableSavedViews={false}
              enableExport={false}
              enableColumnToggle={false}
              enableRowDuplicate={false}
              enableBulkDelete={false}
              enableKeyboardShortcuts={false}
              emptyMessage="Tidak ada bahan yang cocok dengan pencarian atau filter ini."
              onRowClick={(row) => handlePick(row)}
              columns={[
                {
                  key: "sku_code",
                  label_id: "SKU",
                  label_en: "SKU",
                  width: 110,
                  render: (v) => (
                    <span className="font-mono text-[11px] font-bold text-[var(--primary)]">
                      {String(v)}
                    </span>
                  ),
                },
                {
                  key: "name",
                  label_id: "Nama Bahan",
                  label_en: "Item Name",
                  render: (_v, row) => {
                    const alreadyUsed = Boolean(disabledIds?.has(row.id));
                    return (
                      <div className={`flex items-center gap-2.5 ${alreadyUsed ? "opacity-60" : ""}`}>
                        <ItemThumbnail
                          src={row.image_url}
                          alt={row.name}
                          itemType={row.item_type}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--text)]">{row.name}</p>
                          {row.preferred_supplier_name ? (
                            <p className="truncate text-[10.5px] text-[var(--text-muted)]">
                              Pemasok: {row.preferred_supplier_name}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  key: "item_type",
                  label_id: "Jenis",
                  label_en: "Type",
                  width: 115,
                  render: (v) => {
                    const meta = ITEM_TYPE_BADGE[String(v) as InventoryItemType] ?? {
                      label: String(v),
                      tone: "neutral" as StatusTone,
                    };
                    return <StatusBadge label={meta.label} tone={meta.tone} dot />;
                  },
                },
                {
                  key: "base_unit_code",
                  label_id: "Satuan",
                  label_en: "Unit",
                  width: 72,
                  render: (v) => (
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {String(v ?? "unit")}
                    </span>
                  ),
                },
                {
                  key: "reference_unit_cost",
                  label_id: "Harga Patokan",
                  label_en: "Ref Cost",
                  align: "right",
                  width: 130,
                  render: (_v, row) => (
                    <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text)]">
                      {row.item_type === "SUB_RECIPE"
                        ? "Auto Sub-Resep"
                        : !row.cost_visible || row.reference_unit_cost === null
                          ? "Terkunci"
                          : `${formatUnitCostRp(row.reference_unit_cost)}/${row.base_unit_code ?? "unit"}`}
                    </span>
                  ),
                },
                {
                  key: "substitution_group_name",
                  label_id: "Grup Substitusi",
                  label_en: "Substitution",
                  render: (_v, row) => {
                    const names =
                      row.substitution_groups && row.substitution_groups.length > 0
                        ? row.substitution_groups.map((g) => g.name).join(", ")
                        : row.substitution_group_name || "—";
                    return (
                      <span className="line-clamp-2 text-[11px] text-[var(--text-muted)]">
                        {names}
                      </span>
                    );
                  },
                },
              ]}
              actions={(row) => {
                const alreadyUsed = Boolean(disabledIds?.has(row.id));
                if (alreadyUsed) {
                  return <StatusBadge label="Sudah di resep" tone="neutral" />;
                }
                return (
                  <ActionButton
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePick(row);
                    }}
                    className="min-h-8 px-3 text-[11px]"
                  >
                    Pilih
                  </ActionButton>
                );
              }}
            />
          )}
        </div>
      </SurfaceCard>
    </div>
  );
}
