"use client";

import { useMemo } from "react";
import {
  CraftDateInput,
  CraftSelect,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  StatusBadge,
  Trash2,
} from "@craftelist/ui/primitives";
import type { InventoryItemDto } from "@/lib/f3-api";
import { formatCleanNumber, ITEM_TYPE_LABEL, TEMP_ZONE_LABEL } from "./inventory-labels";
import {
  addDaysToIsoDate,
  compareDecimalStrings,
  computeCostDeltaPct,
  divideDecimalStrings,
  generateSuggestedLotCode,
  multiplyDecimalStrings,
  sanitizeDecimalInput,
  type PurchaseStorageLocationRef,
} from "./purchase-form-utils";

export interface DraftPurchaseLine {
  key: string;
  inventory_item_id: string;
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
  items: ReadonlyArray<InventoryItemDto>;
  locations: ReadonlyArray<PurchaseStorageLocationRef>;
  loadingItems: boolean;
  loadingLocations: boolean;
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
  items,
  locations,
  loadingItems,
  loadingLocations,
  onChange,
  onRemove,
}: PurchaseItemLineCardProps) {
  const selectedItem = useMemo(
    () => items.find((i) => i.id === line.inventory_item_id) ?? null,
    [items, line.inventory_item_id],
  );

  const itemOptions = useMemo(
    () =>
      items.map((i) => ({
        value: i.id,
        label: `${i.name}`,
        badge: ITEM_TYPE_LABEL[i.item_type] ?? i.item_type,
        description: `${i.sku_code} · ${i.cost_visible && i.reference_unit_cost !== null ? `Acuan ${formatIdr(i.reference_unit_cost)}/${i.base_unit_code ?? "unit"}` : "Acuan Terkunci"} · Isi ${formatCleanNumber(i.pack_size_base_qty)} ${i.base_unit_code ?? "unit"}`,
        searchText: `${i.sku_code} ${i.name} ${i.item_type}`,
        leading: (
          <ItemThumbnail src={i.image_url} alt={i.name} itemType={i.item_type} size="sm" />
        ),
      })),
    [items],
  );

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

  function handleSelectItem(itemId: string) {
    const item = items.find((i) => i.id === itemId);
    if (!item) {
      onChange({ inventory_item_id: itemId });
      return;
    }
    const validDefaultLoc =
      item.default_storage_location_id &&
      locations.some((loc) => loc.id === item.default_storage_location_id)
        ? item.default_storage_location_id
        : line.storage_location_id || locations[0]?.id || "";
    const qtyBuy = compareDecimalStrings(line.qty_purchased, "0") > 0 ? line.qty_purchased : "1";
    const autoBase = multiplyDecimalStrings(qtyBuy, item.pack_size_base_qty || "1");
    const autoExpiry =
      item.default_shelf_life_days && item.default_shelf_life_days > 0
        ? addDaysToIsoDate(purchaseDate || today, item.default_shelf_life_days)
        : line.expiry_date;
    const autoLot = line.lot_code.trim()
      ? line.lot_code
      : generateSuggestedLotCode(purchaseDate || today, item.sku_code, index + 1);

    onChange({
      inventory_item_id: item.id,
      storage_location_id: validDefaultLoc,
      qty_purchased: qtyBuy,
      qty_base_received: autoBase,
      expiry_date: autoExpiry,
      lot_code: autoLot,
    });
  }

  function handleQtyPurchasedChange(raw: string) {
    const val = sanitizeDecimalInput(raw);
    const patch: Partial<DraftPurchaseLine> = { qty_purchased: val };
    if (selectedItem) {
      patch.qty_base_received = multiplyDecimalStrings(val, selectedItem.pack_size_base_qty || "1");
    }
    if (!line.manual_total_override && line.pack_price.trim() !== "") {
      patch.actual_total_cost = multiplyDecimalStrings(val, line.pack_price);
    }
    onChange(patch);
  }

  function handlePackPriceChange(raw: string) {
    const val = sanitizeDecimalInput(raw);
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
                <span className="truncate text-sm font-semibold text-[var(--text)]">{selectedItem.name}</span>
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="grid gap-3.5 md:grid-cols-2">
        <CraftSelect
          id={`${line.key}-item`}
          label="Bahan / Kemasan"
          labelAddon={
            <InfoTooltip
              title="Pilihan Item"
              content="Secara default menampilkan Bahan Baku dan Kemasan agar tidak salah memilih produk jadi."
            />
          }
          searchable
          searchPlaceholder="Cari nama atau kode SKU..."
          emptyMessage="Tidak ada item yang cocok."
          loading={loadingItems}
          value={line.inventory_item_id}
          onChange={handleSelectItem}
          placeholder="Pilih bahan atau kemasan..."
          options={itemOptions}
        />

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
              className="text-[11px] font-semibold text-[var(--primary)] hover:underline"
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
            <input
              id={`${line.key}-qbuy`}
              type="text"
              inputMode="decimal"
              value={line.qty_purchased}
              onChange={(e) => handleQtyPurchasedChange(e.target.value)}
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
            <input
              id={`${line.key}-qbase`}
              type="text"
              inputMode="decimal"
              value={line.qty_base_received}
              onChange={(e) => onChange({ qty_base_received: sanitizeDecimalInput(e.target.value) })}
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
            <input
              id={`${line.key}-pack`}
              type="text"
              inputMode="decimal"
              value={line.pack_price}
              onChange={(e) => handlePackPriceChange(e.target.value)}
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
            <input
              id={`${line.key}-total`}
              type="text"
              inputMode="decimal"
              readOnly={!line.manual_total_override}
              value={line.actual_total_cost}
              onChange={(e) => onChange({ actual_total_cost: sanitizeDecimalInput(e.target.value) })}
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

      {/* Live Unit Cost Preview & HPP Delta */}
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
