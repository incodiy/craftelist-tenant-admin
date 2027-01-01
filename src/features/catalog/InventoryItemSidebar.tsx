"use client";

import Link from "next/link";
import type { CSSProperties, RefObject } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  ItemThumbnail,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { InventoryItemType } from "@/lib/inventory-items-api";
import { formatUnitCostRp } from "@/lib/number-format";
import { ITEM_TYPE_META } from "./catalog-utils";

interface InventoryItemSidebarProps {
  mode: "create" | "edit";
  itemType: InventoryItemType;
  sku: string;
  name: string;
  catName: string;
  unitCode: string;
  unitLabel: string;
  packSize: string;
  selectedSupplierName: string | null;
  subGroupCount: number;
  imageUrl: string | null;
  computedPreviewUnitCost: number | null;
  canViewCosts: boolean;
  canManageCatalog: boolean;
  isSaving: boolean;
  canSubmit: boolean;
  asideStyle?: CSSProperties;
  asideScrollCls?: string;
  asideContentRef: RefObject<HTMLDivElement | null>;
}

export function InventoryItemSidebar({
  mode,
  itemType,
  sku,
  name,
  catName,
  unitCode,
  unitLabel,
  packSize,
  selectedSupplierName,
  subGroupCount,
  imageUrl,
  computedPreviewUnitCost,
  canViewCosts,
  canManageCatalog,
  isSaving,
  canSubmit,
  asideStyle,
  asideScrollCls = "",
  asideContentRef,
}: InventoryItemSidebarProps) {
  const typeMeta = ITEM_TYPE_META[itemType];
  const isEmpty = !sku.trim() && !name.trim();

  return (
    <aside
      style={asideStyle}
      className={`space-y-4 lg:sticky lg:top-20 lg:self-start ${asideScrollCls}`}
    >
      <div ref={asideContentRef} className="space-y-4">
        <ContextualGuideBanner
          compact
          storageKey="catalog-item-form"
          defaultOpen={isEmpty}
          title="Panduan Input Bahan"
          summary="Gunakan kalkulator harga kemasan agar biaya per satuan dasar otomatis akurat untuk HPP resep."
          items={[
            {
              term: "Kode SKU",
              description: "Klik Generate untuk saran kode unik otomatis sesuai jenis & nama bahan.",
            },
            {
              term: "Grup Substitusi",
              description: "Satu bahan dapat masuk ke beberapa grup pengganti lintas merek (M:N).",
            },
            {
              term: "Umur Simpan",
              description: "Kosongkan bila tidak kedaluwarsa — sistem mengirim flag hapus eksplisit saat simpan.",
            },
          ]}
        />

        <SurfaceCard className="space-y-3">
          <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Item</h2>
          <div className="flex items-center gap-3">
            <ItemThumbnail src={imageUrl} alt={name || "Item"} itemType={itemType} size="lg" />
            <div className="min-w-0 space-y-1">
              <StatusBadge label={typeMeta.label} tone={typeMeta.tone} dot />
              {sku ? <p className="font-mono text-xs font-bold text-[var(--primary)]">{sku}</p> : null}
            </div>
          </div>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Nama</dt>
              <dd className="text-right font-semibold">{name || "-"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Kategori</dt>
              <dd className="text-right font-semibold">{catName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Satuan</dt>
              <dd className="text-right font-semibold">{unitLabel}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Isi Kemasan</dt>
              <dd className="text-right font-mono tabular-nums">
                {packSize || "1"} {unitCode}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Pemasok Utama</dt>
              <dd className="text-right font-semibold">
                {canViewCosts ? (selectedSupplierName ?? "-") : "Terkunci"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Grup Substitusi</dt>
              <dd className="text-right font-semibold">{subGroupCount} grup</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2">
              <dt className="text-[var(--text-muted)]">Biaya / {unitCode}</dt>
              <dd className="font-mono font-bold tabular-nums text-[var(--primary)]">
                {!canViewCosts
                  ? "Terkunci"
                  : computedPreviewUnitCost !== null
                    ? formatUnitCostRp(computedPreviewUnitCost)
                    : "Rp -"}
              </dd>
            </div>
          </dl>
          <div className="flex flex-col gap-2 pt-1">
            {canManageCatalog ? (
              <ActionButton
                type="submit"
                form="inventory-item-form"
                disabled={isSaving || !canSubmit}
                className="w-full justify-center"
              >
                {isSaving
                  ? "Menyimpan..."
                  : mode === "edit"
                    ? "Simpan Perubahan"
                    : "Simpan Item"}
              </ActionButton>
            ) : null}
            <Link
              href="/catalog?tab=items"
              className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-elevated)]"
            >
              Batal
            </Link>
          </div>
        </SurfaceCard>
      </div>
    </aside>
  );
}
