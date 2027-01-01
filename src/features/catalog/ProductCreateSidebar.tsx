"use client";

import Link from "next/link";
import type { CSSProperties, RefObject } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  ItemThumbnail,
  MoneyText,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { formatUnitCostRp } from "@/lib/number-format";

interface ProductCreateSidebarProps {
  name: string;
  sku: string;
  price: string;
  imageUrl: string | null;
  isPublished: boolean;
  filledLineCount: number;
  estHppPerUnit: number;
  estMargin: number | null;
  canViewCosts: boolean;
  canManageCatalog: boolean;
  isSaving: boolean;
  canSubmit: boolean;
  asideStyle?: CSSProperties;
  asideScrollCls?: string;
  asideContentRef: RefObject<HTMLDivElement | null>;
}

export function ProductCreateSidebar({
  name,
  sku,
  price,
  imageUrl,
  isPublished,
  filledLineCount,
  estHppPerUnit,
  estMargin,
  canViewCosts,
  canManageCatalog,
  isSaving,
  canSubmit,
  asideStyle,
  asideScrollCls = "",
  asideContentRef,
}: ProductCreateSidebarProps) {
  return (
    <aside
      style={asideStyle}
      className={`space-y-4 lg:sticky lg:top-20 lg:self-start ${asideScrollCls}`}
    >
      <div ref={asideContentRef} className="space-y-4">
        <ContextualGuideBanner
          compact
          storageKey="catalog-product-create"
          defaultOpen={!name.trim() && filledLineCount === 0}
          title="Mau Simulasi Harga & BEP Dulu?"
          summary="Halaman ini langsung membuat Produk + Varian + Resep aktif. Untuk uji banding supplier, gunakan Product Studio melalui tombol R&D Studio di bar atas."
        />
        <SurfaceCard className="space-y-3">
          <h2 className="text-sm font-bold text-[var(--text)]">Pratinjau Produk</h2>
          <div className="flex items-center gap-3">
            <ItemThumbnail src={imageUrl} alt={name || "Produk"} itemType="FINISHED_GOOD" size="lg" />
            <StatusBadge
              label={isPublished ? "Akan Tayang" : "Draf"}
              tone={isPublished ? "success" : "neutral"}
              dot
            />
          </div>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Nama</dt>
              <dd className="text-right font-semibold">{name || "-"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">SKU</dt>
              <dd className="font-mono font-semibold">{sku || "-"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Baris Bahan</dt>
              <dd className="font-mono font-semibold tabular-nums">{filledLineCount}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-[var(--border)] pt-2">
              <dt className="text-[var(--text-muted)]">Harga Jual</dt>
              <dd className="font-bold">
                <MoneyText value={price.trim() || "0"} />
              </dd>
            </div>
            {canViewCosts ? (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Est. HPP Bahan / unit</dt>
                  <dd className="font-mono font-semibold tabular-nums">
                    {estHppPerUnit > 0 ? formatUnitCostRp(estHppPerUnit) : "-"}
                  </dd>
                </div>
                {estMargin !== null ? (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Est. Laba Kotor</dt>
                    <dd
                      className={`font-mono font-bold tabular-nums ${
                        estMargin <= 0 ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"
                      }`}
                    >
                      {formatUnitCostRp(estMargin)}
                    </dd>
                  </div>
                ) : null}
              </>
            ) : null}
          </dl>
          <div className="flex flex-col gap-2 pt-1">
            {canManageCatalog ? (
              <ActionButton
                type="submit"
                form="product-create-form"
                disabled={isSaving || !canSubmit}
                className="w-full justify-center"
              >
                {isSaving ? "Menyimpan..." : "Simpan Produk + Resep"}
              </ActionButton>
            ) : null}
            <Link
              href="/catalog?tab=products"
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
