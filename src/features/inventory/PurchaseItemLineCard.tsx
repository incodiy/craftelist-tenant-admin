"use client";

import { useMemo } from "react";
import {
  CraftDateInput,
  CraftSelect,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  Search,
  StatusBadge,
  Trash2,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { InventoryItemDto } from "@/lib/f3-api";
import { formatCleanNumber, ITEM_TYPE_LABEL, TEMP_ZONE_LABEL } from "./inventory-labels";
import {
  compareDecimalStrings,
  computeCostDeltaPct,
  divideDecimalStrings,
  generateSuggestedLotCode,
  multiplyDecimalStrings,
  type PurchaseStorageLocationRef,
} from "./purchase-form-utils";

export interface DraftPurchaseLine {
  key: string;
  inventory_item_id: string;
  selectedItem: InventoryItemDto | null;
  storage_location_id: string;
  lot_code: string;
  qty_purchased: string;
  qty_base_received: string;
  pack_price: string;
  actual_total_cost: string;
  manual_total_override: boolean;
  expiry_date: string;
  update_reference_cost: boolean;
}

interface PurchaseItemLineCardProps {
  line: DraftPurchaseLine;
  index: number;
  purchaseDate: string;
  today: string;
  canRemove: boolean;
  isDuplicateLot: boolean;
  locations: ReadonlyArray<PurchaseStorageLocationRef>;
  loadingLocations: boolean;
  onOpenItemPicker: () => void;
  onChange: (patch: Partial<DraftPurchaseLine>) => void;
  onRemove: () => void;
}

export function PurchaseItemLineCard({
  line,
  index,
  purchaseDate,
  today,
  canRemove,
  isDuplicateLot,
  locations,
  loadingLocations,
  onOpenItemPicker,
  onChange,
  onRemove,
}: PurchaseItemLineCardProps) {
  const selectedItem = line.selectedItem;

  const locationOptions = useMemo(
    () =>
      locations.map((loc) => ({
        value: loc.id,
        label: loc.name,
        badge: loc.is_central_kitchen ? "Gudang Pusat" : undefined,
        description: `${loc.warehouse_name ?? "Gudang"}${loc.temperature_zone ? ` · ${TEMP_ZONE_LABEL[loc.temperature_zone] ?? loc.temperature_zone}` : ""}`,
        searchText: `${loc.code} ${loc.name} ${loc.warehouse_name ?? ""}`,
      })),
    [locations],
  );

  const baseUnit = selectedItem?.base_unit_code ?? "unit";
  const actualUnitCost =
    compareDecimalStrings(line.qty_base_received, "0") > 0 &&
    compareDecimalStrings(line.actual_total_cost, "0") >= 0
      ? divideDecimalStrings(line.actual_total_cost, line.qty_base_received)
      : "0";
  const deltaPct =
    selectedItem && selectedItem.cost_visible && selectedItem.reference_unit_cost !== null
      ? computeCostDeltaPct(actualUnitCost, selectedItem.reference_unit_cost)
      : null;
  const isZeroCost =
    line.actual_total_cost.trim() !== "" && compareDecimalStrings(line.actual_total_cost, "0") === 0;
  const isBigDelta = deltaPct !== null && Math.abs(deltaPct) >= 20;

  function handleQtyPurchasedChange(val: string) {
    const patch: Partial<DraftPurchaseLine> = { qty_purchased: val };
    if (selectedItem) {
      patch.qty_base_received = multiplyDecimalStrings(val, selectedItem.pack_size_base_qty || "1");
    }
    if (!line.manual_total_override && line.pack_price.trim() !== "") {
      patch.actual_total_cost = multiplyDecimalStrings(val, line.pack_price);
    }
    onChange(patch);
  }

  function handlePackPriceChange(val: string) {
    const patch: Partial<DraftPurchaseLine> = { pack_price: val };
    if (!line.manual_total_override) {
      patch.actual_total_cost = multiplyDecimalStrings(line.qty_purchased, val);
    }
    onChange(patch);
  }

  return (
    <div className="space-y-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {selectedItem ? (
            <ItemThumbnail
              src={selectedItem.image_url}
              alt={selectedItem.name}
              itemType={selectedItem.item_type}
              size="sm"
            />
          ) : null}
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Baris Item #{index + 1}
            </span>
            {selectedItem ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-[var(--text)]">
                  {selectedItem.name}
                </span>
                <StatusBadge
                  label={ITEM_TYPE_LABEL[selectedItem.item_type] ?? selectedItem.item_type}
                  tone="neutral"
                />
              </div>
            ) : null}
          </div>
        </div>
        {canRemove ? (
          <button
            type="button"
            aria-label={`Hapus baris ${index + 1}`}
            onClick={onRemove}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="grid gap-3.5 md:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor={`${line.key}-item-btn`} className="block text-xs font-semibold text-[var(--text)]">
              Bahan / Kemasan
            </label>
            <InfoTooltip
              title="Pencarian Server-Side"
              content="Membuka tabel katalog terpaginasi sehingga ribuan bahan tetap cepat dicari berdasarkan nama, SKU, kategori, atau jenis."
            />
          </div>
          <button
            id={`${line.key}-item-btn`}
            type="button"
            onClick={onOpenItemPicker}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-left transition hover:border-[var(--primary)]/60"
          >
            {selectedItem ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--text)]">{selectedItem.name}</p>
                <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                  {selectedItem.sku_code} · Isi {formatCleanNumber(selectedItem.pack_size_base_qty)}{" "}
                  {selectedItem.base_unit_code ?? "unit"}
                </p>
              </div>
            ) : (
              <span className="text-xs text-[var(--text-muted)]">Pilih bahan atau kemasan...</span>
            )}
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </button>
        </div>

        <CraftSelect
          id={`${line.key}-loc`}
          label="Lokasi Simpan"
          labelAddon={
            <InfoTooltip
              title="Lokasi Simpan Sesuai Outlet"
              content="Hanya menampilkan rak milik outlet penerima terpilih atau Gudang Pusat."
            />
          }
          searchable
          searchPlaceholder="Cari rak atau gudang..."
          emptyMessage="Tidak ada lokasi simpan untuk outlet ini."
          loading={loadingLocations}
          value={line.storage_location_id}
          onChange={(v) => onChange({ storage_location_id: v })}
          placeholder="Pilih lokasi simpan..."
          options={locationOptions}
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <label htmlFor={`${line.key}-lot`} className="block text-xs font-semibold text-[var(--text)]">
                Kode Lot Unik
              </label>
              <InfoTooltip
                title="Kode Lot FEFO"
                content="Wajib unik untuk setiap lot pembelian agar stok lama, opname, dan write-off dapat dilacak akurat."
              />
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({
                  lot_code: generateSuggestedLotCode(
                    purchaseDate || today,
                    selectedItem?.sku_code ?? "ITEM",
                    index + 1,
                  ),
                })
              }
              className="cursor-pointer text-[11px] font-semibold text-[var(--primary)] hover:underline"
            >
              Buat Otomatis
            </button>
          </div>
          <input
            id={`${line.key}-lot`}
            value={line.lot_code}
            onChange={(e) => onChange({ lot_code: e.target.value })}
            placeholder="Mis. LOT-20261226-BHN01-01"
            required
            className={`min-h-10 w-full rounded-xl border bg-[var(--surface)] px-3 font-mono text-sm ${
              isDuplicateLot ? "border-[var(--danger)]" : "border-[var(--border)]"
            }`}
          />
          {isDuplicateLot ? (
            <p className="text-[11px] font-medium text-[var(--danger-fg)]">
              Kode lot ini duplikat dengan baris lain dalam pembelian ini.
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor={`${line.key}-exp`} className="block text-xs font-semibold text-[var(--text)]">
              Tanggal Kedaluwarsa (opsional)
            </label>
            <InfoTooltip
              title="Prioritas FEFO (SP-02)"
              content="Stok dengan tanggal kedaluwarsa paling dekat akan dipakai lebih dulu. Lot yang sudah lewat tanggal dilarang masuk pada pembelian baru."
            />
          </div>
          <CraftDateInput
            id={`${line.key}-exp`}
            ariaLabel="Tanggal Kedaluwarsa"
            min={today}
            value={line.expiry_date}
            onChange={(val) => onChange({ expiry_date: val })}
            placeholder="Pilih kedaluwarsa..."
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor={`${line.key}-qbuy`} className="block text-xs font-semibold text-[var(--text)]">
              Qty Kemasan Dibeli
            </label>
            <InfoTooltip
              title="Jumlah Kemasan"
              content="Jumlah kemasan/pak sesuai nota supplier (contoh: 2 dus, 5 karung)."
            />
          </div>
          <div className="relative">
            <FormattedNumberInput
              id={`${line.key}-qbuy`}
              value={line.qty_purchased}
              onValueChange={handleQtyPurchasedChange}
              allowDecimal
              placeholder="1"
              required
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 pr-20 font-mono text-sm tabular-nums"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[var(--text-muted)]">
              kemasan
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor={`${line.key}-qbase`} className="block text-xs font-semibold text-[var(--text)]">
              Qty Diterima (Unit Dasar)
            </label>
            <InfoTooltip
              title="Konversi ke Unit Dasar"
              content="Otomatis terisi dari Qty Kemasan × Isi per Kemasan di Master Item. Boleh disesuaikan jika ada selisih timbang aktual."
            />
          </div>
          <div className="relative">
            <FormattedNumberInput
              id={`${line.key}-qbase`}
              value={line.qty_base_received}
              onValueChange={(val) => onChange({ qty_base_received: val })}
              allowDecimal
              placeholder="0"
              required
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 pr-16 font-mono text-sm tabular-nums"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-semibold text-[var(--text-muted)]">
              {baseUnit}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor={`${line.key}-pack`} className="block text-xs font-semibold text-[var(--text)]">
              Harga per Kemasan (Rp)
            </label>
            <InfoTooltip
              title="Harga Beli Nota"
              content="Harga per 1 kemasan sesuai faktur. Mengubah angka ini otomatis menghitung Total Biaya Aktual."
            />
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
              Rp
            </span>
            <FormattedNumberInput
              id={`${line.key}-pack`}
              value={line.pack_price}
              onValueChange={handlePackPriceChange}
              allowDecimal
              placeholder="0"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <label htmlFor={`${line.key}-total`} className="block text-xs font-semibold text-[var(--text)]">
                Total Biaya Aktual (Rp)
              </label>
              <InfoTooltip
                title="Biaya Aktual Lot"
                content="Otomatis = Qty Kemasan × Harga per Kemasan. Aktifkan 'Ubah manual' bila ada diskon, ongkir, atau pembulatan faktur."
              />
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <input
                type="checkbox"
                checked={line.manual_total_override}
                onChange={(e) => {
                  const manual = e.target.checked;
                  onChange({
                    manual_total_override: manual,
                    actual_total_cost: manual
                      ? line.actual_total_cost
                      : multiplyDecimalStrings(line.qty_purchased, line.pack_price),
                  });
                }}
                className="h-3.5 w-3.5 accent-[var(--primary)]"
              />
              Ubah manual
            </label>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
              Rp
            </span>
            <FormattedNumberInput
              id={`${line.key}-total`}
              readOnly={!line.manual_total_override}
              value={line.actual_total_cost}
              onValueChange={(val) => onChange({ actual_total_cost: val })}
              allowDecimal
              placeholder="0"
              required
              className={`min-h-10 w-full rounded-xl border border-[var(--border)] pl-9 pr-3 font-mono text-sm tabular-nums ${
                line.manual_total_override
                  ? "bg-[var(--surface)]"
                  : "bg-[var(--surface-elevated)]/70 text-[var(--text)]"
              }`}
            />
          </div>
        </div>
      </div>

      {selectedItem && compareDecimalStrings(line.qty_base_received, "0") > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/70 px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--text-muted)]">Harga satuan aktual lot:</span>
            <span className="font-mono font-bold text-[var(--text)] tabular-nums">
              {formatIdr(actualUnitCost)} / {baseUnit}
            </span>
            <span className="text-[var(--text-muted)]">
              (Acuan:{" "}
              {selectedItem.cost_visible && selectedItem.reference_unit_cost !== null
                ? `${formatIdr(selectedItem.reference_unit_cost)} / ${baseUnit}`
                : "Terkunci"}
              )
            </span>
          </div>
          {deltaPct !== null && deltaPct !== 0 ? (
            <StatusBadge
              label={`${deltaPct > 0 ? "+" : ""}${deltaPct}% ${isBigDelta ? "Cek Harga" : "vs Acuan"}`}
              tone={deltaPct > 0 ? (isBigDelta ? "danger" : "warning") : "success"}
            />
          ) : null}
        </div>
      ) : null}

      <div className="space-y-1">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text)]">
          <input
            type="checkbox"
            checked={line.update_reference_cost}
            onChange={(e) => onChange({ update_reference_cost: e.target.checked })}
            className="h-4 w-4 accent-[var(--primary)]"
          />
          Perbarui biaya acuan HPP bahan berdasarkan harga lot ini
          <InfoTooltip
            title="Sinkronisasi HPP Simulator"
            content="Jika dicentang dan biaya lot > Rp 0, harga satuan lot ini akan menjadi acuan baru di Kalkulator HPP."
          />
        </label>
        {isZeroCost && line.update_reference_cost ? (
          <p className="text-[11px] font-medium text-[var(--warning-fg)]">
            Catatan: Karena biaya aktual Rp 0 (lot bonus/sampel), server otomatis mempertahankan biaya acuan HPP lama agar simulasi margin tidak menjadi Rp 0.
          </p>
        ) : null}
      </div>
    </div>
  );
}
