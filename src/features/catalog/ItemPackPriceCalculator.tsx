"use client";

import { InfoTooltip, SurfaceCard } from "@craftelist/ui/primitives";
import {
  computePackUnitCostPreview,
  formatUnitCostRp,
} from "@/lib/number-format";
import {
  sanitizeDecimalInput,
  sanitizeIntInput,
  zeroSelectInputProps,
} from "@/features/plans/plan-helpers";

interface ItemPackPriceCalculatorProps {
  unitCode: string;
  priceInputMode: "pack" | "unit";
  onChangeMode: (mode: "pack" | "unit") => void;
  packPrice: string;
  onChangePackPrice: (v: string) => void;
  packSize: string;
  onChangePackSize: (v: string) => void;
  unitCost: string;
  onChangeUnitCost: (v: string) => void;
  minStock: string;
  onChangeMinStock: (v: string) => void;
  shelfLife: string;
  onChangeShelfLife: (v: string) => void;
  preferredSupplierName: string | null;
  syncSupplierQuote: boolean;
  onChangeSyncSupplierQuote: (v: boolean) => void;
}

const NUM_INPUT =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";

export function ItemPackPriceCalculator({
  unitCode,
  priceInputMode,
  onChangeMode,
  packPrice,
  onChangePackPrice,
  packSize,
  onChangePackSize,
  unitCost,
  onChangeUnitCost,
  minStock,
  onChangeMinStock,
  shelfLife,
  onChangeShelfLife,
  preferredSupplierName,
  syncSupplierQuote,
  onChangeSyncSupplierQuote,
}: ItemPackPriceCalculatorProps) {
  const unit = unitCode || "unit";
  const previewPerUnit =
    priceInputMode === "pack"
      ? computePackUnitCostPreview(packPrice, packSize)
      : Number(unitCost) >= 0 && unitCost.trim() !== ""
        ? Number(unitCost)
        : null;

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">
            2. Harga Beli Kemasan, Stok &amp; Umur Simpan
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Masukkan harga 1 kemasan utuh saat belanja agar biaya per <strong>{unit}</strong> terhitung otomatis.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onChangeMode("pack")}
            className={`rounded-lg px-2.5 py-1 transition ${
              priceInputMode === "pack"
                ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            Dari Harga Kemasan
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("unit")}
            className={`rounded-lg px-2.5 py-1 transition ${
              priceInputMode === "unit"
                ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            Manual Rp/{unit}
          </button>
        </div>
      </div>

      {priceInputMode === "pack" ? (
        <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor="item-pack-price" className="text-xs font-semibold text-[var(--text)]">
                  Harga Beli 1 Kemasan (Rp)
                </label>
                <InfoTooltip
                  title="Harga Beli Kemasan"
                  content={`Contoh: beli 1 kg cokelat seharga 200000 -> isi 200000 di sini dan 1000 di Isi per Kemasan (${unit}).`}
                />
              </div>
              <div className="relative">
                <input
                  id="item-pack-price"
                  inputMode="decimal"
                  value={packPrice}
                  {...zeroSelectInputProps}
                  onChange={(e) => onChangePackPrice(sanitizeDecimalInput(e.target.value))}
                  placeholder="Mis. 200000"
                  className={`${NUM_INPUT} pr-10`}
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                  Rp
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor="item-pack-size" className="text-xs font-semibold text-[var(--text)]">
                  Isi per 1 Kemasan Beli ({unit})
                </label>
                <InfoTooltip
                  title={`Isi Kemasan (${unit})`}
                  content={`Selalu mengikuti Satuan Dasar item (${unit}). Contoh: 1 kg -> isi 1000 gr, 1 blok butter -> isi 227 gr.`}
                />
              </div>
              <div className="relative">
                <input
                  id="item-pack-size"
                  inputMode="decimal"
                  value={packSize}
                  {...zeroSelectInputProps}
                  onChange={(e) => onChangePackSize(sanitizeDecimalInput(e.target.value))}
                  placeholder="Mis. 1000"
                  required
                  className={`${NUM_INPUT} pr-12`}
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                  {unit}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/8 px-3.5 py-2.5 text-xs">
            <div>
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Hasil Otomatis Biaya per Satuan Dasar
              </p>
              <p className="text-[10.5px] text-[var(--text-muted)]">
                Dihitung ulang secara presisi di server saat disimpan (maks 2 desimal ditampilkan).
              </p>
            </div>
            <p className="font-mono text-base font-bold tabular-nums text-[var(--primary)]">
              {previewPerUnit !== null ? `${formatUnitCostRp(previewPerUnit)} / ${unit}` : `Rp - / ${unit}`}
            </p>
          </div>

          {preferredSupplierName ? (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]">
              <input
                type="checkbox"
                checked={syncSupplierQuote}
                onChange={(e) => onChangeSyncSupplierQuote(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              <span>
                Simpan harga kemasan ini juga sebagai penawaran aktif{" "}
                <strong>{preferredSupplierName}</strong>
              </span>
            </label>
          ) : (
            <p className="text-[11px] text-[var(--text-muted)]">
              Tips: pilih <strong>Pemasok Utama</strong> pada Bagian 1 bila ingin harga kemasan ini otomatis tersimpan ke Daftar Harga Pemasok.
            </p>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="item-unit-cost" className="block text-xs font-semibold text-[var(--text)]">
              Biaya Patokan per {unit} (Rp)
            </label>
            <div className="relative">
              <input
                id="item-unit-cost"
                inputMode="decimal"
                value={unitCost}
                {...zeroSelectInputProps}
                onChange={(e) => onChangeUnitCost(sanitizeDecimalInput(e.target.value))}
                placeholder="Mis. 80 atau 18.5"
                required
                className={`${NUM_INPUT} pr-14`}
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                Rp/{unit}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="item-pack-size-manual" className="block text-xs font-semibold text-[var(--text)]">
              Isi per 1 Kemasan Beli ({unit})
            </label>
            <div className="relative">
              <input
                id="item-pack-size-manual"
                inputMode="decimal"
                value={packSize}
                {...zeroSelectInputProps}
                onChange={(e) => onChangePackSize(sanitizeDecimalInput(e.target.value))}
                placeholder="Mis. 1000"
                required
                className={`${NUM_INPUT} pr-12`}
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                {unit}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 border-t border-[var(--border)]/60 pt-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <label htmlFor="item-min-stock" className="text-xs font-semibold text-[var(--text)]">
              Batas Peringatan Stok Minimum ({unit})
            </label>
            <InfoTooltip
              title="Peringatan Stok Menipis"
              content={`Jika sisa stok gudang ≤ nilai ini (${unit}), sistem otomatis menampilkan peringatan stok menipis di Owner Cockpit & notifikasi harian. Isi 0 untuk menonaktifkan.`}
            />
          </div>
          <div className="relative">
            <input
              id="item-min-stock"
              inputMode="decimal"
              value={minStock}
              {...zeroSelectInputProps}
              onChange={(e) => onChangeMinStock(sanitizeDecimalInput(e.target.value))}
              placeholder="0"
              required
              className={`${NUM_INPUT} pr-12`}
            />
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
              {unit}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <label htmlFor="item-shelf-life" className="text-xs font-semibold text-[var(--text)]">
              Umur Simpan Default (hari)
            </label>
            <InfoTooltip
              title="Umur Simpan FEFO"
              content="Dipakai sebagai estimasi tanggal kedaluwarsa otomatis saat barang masuk lot gudang (FEFO)."
            />
          </div>
          <div className="relative">
            <input
              id="item-shelf-life"
              inputMode="numeric"
              value={shelfLife}
              {...zeroSelectInputProps}
              onChange={(e) => onChangeShelfLife(sanitizeIntInput(e.target.value))}
              placeholder="Opsional"
              className={`${NUM_INPUT} pr-12`}
            />
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
              hari
            </span>
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}
