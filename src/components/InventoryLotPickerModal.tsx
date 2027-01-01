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
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import { listInventoryLots, type InventoryLotDto } from "@/lib/f4-api";
import { formatQty, getExpiryState } from "@/features/inventory/inventory-labels";

type LotPickerRow = InventoryLotDto & Record<string, unknown>;

export interface InventoryLotPickerModalProps {
  open: boolean;
  auth: TenantAuthOptions;
  outletId?: string;
  warehouseId?: string;
  excludeExpired?: boolean;
  hideEmpty?: boolean;
  disabledIds?: Set<string>;
  todayIso?: string;
  title?: string;
  onClose: () => void;
  onSelect: (lot: InventoryLotDto) => void;
}

/**
 * Reusable server-paginated table modal (`CraftTable`) for picking an FEFO inventory lot
 * safely across thousands of lots in Opname and Transfer forms (`Enh-24`).
 */
export function InventoryLotPickerModal({
  open,
  auth,
  outletId,
  warehouseId,
  excludeExpired = false,
  hideEmpty = true,
  disabledIds,
  todayIso,
  title = "Pilih Lot Persediaan FEFO",
  onClose,
  onSelect,
}: InventoryLotPickerModalProps) {
  const [rawSearch, setRawSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setRawSearch("");
      setDebouncedSearch("");
      setSourceFilter("");
      setFetchError(null);
      return;
    }
    const timer = window.setTimeout(() => searchRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setDebouncedSearch(rawSearch.trim()), 250);
    return () => window.clearTimeout(t);
  }, [rawSearch, open]);

  const handlePick = useCallback(
    (lot: InventoryLotDto) => {
      if (disabledIds?.has(lot.id)) return;
      onSelect(lot);
      onClose();
    },
    [disabledIds, onSelect, onClose],
  );

  const sourceOptions = useMemo(
    () => [
      { value: "", label: "Semua Asal Lot" },
      { value: "PURCHASE", label: "Pembelian" },
      { value: "PRODUCTION", label: "Produksi" },
      { value: "TRANSFER", label: "Transfer Masuk" },
      { value: "ADJUSTMENT", label: "Penyesuaian / Opname" },
    ],
    [],
  );

  const fetcher = useCallback(
    async (params: { page: number; pageSize: number }) => {
      setFetchError(null);
      try {
        const res = await listInventoryLots(auth, {
          page: params.page,
          perPage: params.pageSize,
          outletId: outletId || undefined,
          warehouseId: warehouseId || undefined,
          sourceType: sourceFilter || undefined,
          search: debouncedSearch || undefined,
          hideEmpty,
          status: excludeExpired ? "active" : undefined,
        });
        const total = res.meta?.total ?? res.data.length;
        return {
          data: res.data as LotPickerRow[],
          total,
          totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
        };
      } catch (err) {
        setFetchError(err instanceof Error ? err.message : "Gagal memuat daftar lot.");
        throw err;
      }
    },
    [auth, outletId, warehouseId, sourceFilter, debouncedSearch, hideEmpty, excludeExpired],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <SurfaceCard className="flex max-h-[88vh] w-full max-w-5xl flex-col gap-3 overflow-hidden p-4 shadow-2xl sm:p-5">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">{title}</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Pencarian dan filter diproses langsung di server (aman untuk ribuan lot).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              ref={searchRef}
              value={rawSearch}
              onChange={(e) => setRawSearch(e.target.value)}
              placeholder="Cari kode lot, SKU, nama bahan, atau rak..."
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm"
            />
          </div>
          <CraftSelect
            id="lot-picker-source"
            value={sourceFilter}
            onChange={setSourceFilter}
            options={sourceOptions}
          />
        </div>

        {fetchError ? (
          <ErrorState message={fetchError} onRetry={() => setRetryTick((t) => t + 1)} />
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto">
          <CraftTable<LotPickerRow>
            key={`${outletId ?? ""}:${warehouseId ?? ""}:${sourceFilter}:${debouncedSearch}:${pageSize}:${retryTick}`}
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
            enableAuditDrawer={false}
            emptyMessage="Tidak ada lot yang cocok dengan filter."
            onRowClick={(row) => handlePick(row)}
            columns={[
              {
                key: "lot_code",
                label_id: "Kode Lot & Bahan",
                label_en: "Lot & Item",
                render: (_v, row) => (
                  <div className="flex items-center gap-2.5">
                    <ItemThumbnail src={row.image_url} alt={row.item_name} itemType={row.item_type} size="sm" />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.lot_code}</p>
                      <p className="truncate text-xs text-[var(--text)]">
                        {row.item_name} <span className="font-mono text-[10px] text-[var(--text-muted)]">({row.item_sku})</span>
                      </p>
                      <p className="truncate text-[10px] text-[var(--text-muted)]">
                        {row.warehouse_name} · {row.storage_location_name}
                      </p>
                    </div>
                  </div>
                ),
              },
              {
                key: "qty_remaining",
                label_id: "Sisa Stok",
                label_en: "Remaining",
                align: "right",
                render: (_v, row) => (
                  <span className="font-mono text-xs font-bold tabular-nums">
                    {formatQty(row.qty_remaining, row.base_unit_code)}
                  </span>
                ),
              },
              {
                key: "expiry_date",
                label_id: "Kedaluwarsa",
                label_en: "Expiry",
                render: (_v, row) => {
                  const exp = getExpiryState(row.expiry_date, todayIso);
                  return (
                    <div className="flex flex-col items-start gap-0.5">
                      <span className="font-mono text-xs tabular-nums">{formatIndoDateShort(row.expiry_date)}</span>
                      {exp.kind === "expired" ? <StatusBadge label="Kedaluwarsa" tone="danger" /> : null}
                      {exp.kind === "soon" ? <StatusBadge label={exp.label} tone="warning" /> : null}
                    </div>
                  );
                },
              },
            ]}
            actions={(row) => {
              const disabled = Boolean(disabledIds?.has(row.id));
              return (
                <ActionButton
                  type="button"
                  disabled={disabled}
                  onClick={() => handlePick(row)}
                  className="min-h-8 px-3 text-xs"
                >
                  {disabled ? "Dipilih" : "Pilih"}
                </ActionButton>
              );
            }}
          />
        </div>
      </SurfaceCard>
    </div>
  );
}
