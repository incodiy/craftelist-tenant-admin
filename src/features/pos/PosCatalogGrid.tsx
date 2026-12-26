"use client";

import type { RefObject } from "react";
import {
  ActionButton,
  AlertTriangle,
  Clock,
  EmptyState,
  Eye,
  ItemThumbnail,
  Package,
  Search,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  X,
} from "@craftelist/ui/primitives";
import type { MasterRefItem, ProductDto, ProductVariantDto } from "@/lib/f3-api";
import {
  formatDecimalRupiah,
  formatQtyBadge,
  parseDecimalToScaled,
  stripHtmlPreview,
} from "./pos-utils";

interface PosCatalogGridProps {
  searchRef: RefObject<HTMLInputElement | null>;
  search: string;
  onSearchChange: (val: string) => void;
  onBarcodeEnter: (code: string) => void;
  categories: MasterRefItem[];
  categoryId: string;
  onCategoryChange: (id: string) => void;
  orderType: "WALK_IN" | "PRE_ORDER";
  inStockOnly: boolean;
  onInStockOnlyChange: (val: boolean) => void;
  products: ProductDto[];
  qtyByVariant: Map<string, number>;
  page: number;
  totalPages: number;
  totalCount: number;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
  onQuickAdd: (product: ProductDto, variant: ProductVariantDto) => void;
  onOpenDetail: (product: ProductDto) => void;
}

export function PosCatalogGrid({
  searchRef,
  search,
  onSearchChange,
  onBarcodeEnter,
  categories,
  categoryId,
  onCategoryChange,
  orderType,
  inStockOnly,
  onInStockOnlyChange,
  products,
  qtyByVariant,
  page,
  totalPages,
  totalCount,
  loading,
  onPageChange,
  onQuickAdd,
  onOpenDetail,
}: PosCatalogGridProps) {
  const flatCards = products.flatMap((p) =>
    p.variants
      .filter((v) => v.is_active)
      .map((v) => ({ product: p, variant: v })),
  );

  return (
    <SurfaceCard className="space-y-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && search.trim()) {
                  e.preventDefault();
                  onBarcodeEnter(search.trim());
                }
              }}
              placeholder="[F2] Cari nama, SKU, atau scan barcode (Enter untuk tambah)..."
              className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] pl-9 pr-3 text-sm text-[var(--text)] outline-none transition focus:border-[var(--primary)]"
            />
          </div>
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
            >
              <X className="h-3.5 w-3.5" /> Reset
            </button>
          ) : null}
          {orderType === "WALK_IN" ? (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3 text-xs font-semibold text-[var(--text)]">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => onInStockOnlyChange(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              Stok Tersedia
            </label>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCategoryChange("")}
            className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition ${
              categoryId === ""
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(cat.id)}
                className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition ${
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-56 w-full rounded-2xl" />
          ))}
        </div>
      ) : flatCards.length === 0 ? (
        <EmptyState
          title="Produk tidak ditemukan"
          description="Coba ubah filter kategori, kata kunci, atau nonaktifkan filter Stok Tersedia."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {flatCards.map(({ product, variant }) => {
            const inCart = qtyByVariant.get(variant.id) ?? 0;
            const hasStockInfo = variant.available_qty !== undefined && variant.available_qty !== null;
            const stockScaled = parseDecimalToScaled(variant.available_qty);
            const isOutOfStock = orderType === "WALK_IN" && hasStockInfo && stockScaled <= BigInt(0);
            const excerpt = stripHtmlPreview(product.description, 78);

            return (
              <div
                key={variant.id}
                className={`group flex flex-col justify-between overflow-hidden rounded-2xl border transition ${
                  isOutOfStock
                    ? "border-[var(--border)] bg-[var(--surface-elevated)]/40 opacity-75"
                    : inCart > 0
                      ? "border-[var(--primary)] bg-[var(--primary)]/5 shadow-sm"
                      : "border-[var(--border)] bg-[var(--surface-elevated)]/60 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:shadow-md"
                }`}
              >
                <div className="relative flex items-center justify-between gap-2 border-b border-[var(--border)]/60 bg-[var(--surface)]/70 p-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ItemThumbnail
                      src={product.image_public_url}
                      alt={product.name}
                      size="md"
                      itemType="FINISHED_GOOD"
                    />
                    <div className="min-w-0">
                      <span className="inline-block rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                        {variant.sku_code}
                      </span>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {inCart > 0 ? (
                          <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary-fg)]">
                            {inCart}× di keranjang
                          </span>
                        ) : null}
                        {variant.has_expiring_soon && !isOutOfStock ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--warning-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning-fg)]">
                            <AlertTriangle className="h-2.5 w-2.5" /> ≤7h
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Lihat detail ${product.name}`}
                    title="Lihat detail & deskripsi lengkap"
                    onClick={() => onOpenDetail(product)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <div className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--text)]">
                      {product.name} — {variant.name}
                    </div>
                    {excerpt ? (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                        {excerpt}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      {orderType === "WALK_IN" && hasStockInfo ? (
                        <StatusBadge
                          label={isOutOfStock ? "Stok Habis" : `Stok ${formatQtyBadge(variant.available_qty)}`}
                          tone={isOutOfStock ? "danger" : stockScaled <= BigInt(50000) ? "warning" : "success"}
                        />
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                          <Package className="h-3 w-3" /> {orderType === "PRE_ORDER" ? `Bobot PO ${variant.po_quota_weight}` : "Cabang Aktif"}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" />
                        {(variant.prep_time_minutes ?? 0) > 0 ? `±${variant.prep_time_minutes} mnt` : "Siap saji"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)]/50 pt-2.5">
                    <span className="font-mono text-sm font-bold text-[var(--primary)] tabular-nums">
                      {formatDecimalRupiah(variant.selling_price)}
                    </span>
                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={() => onQuickAdd(product, variant)}
                      className={`min-h-8 rounded-lg px-2.5 text-[11px] font-semibold transition ${
                        isOutOfStock
                          ? "cursor-not-allowed border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                          : "bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
                      }`}
                    >
                      {isOutOfStock ? "Habis" : "+ Tambah"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
        <span className="tabular-nums">
          Total <strong className="text-[var(--text)]">{totalCount}</strong> produk · Halaman{" "}
          <strong className="text-[var(--text)]">{page}</strong> / {Math.max(1, totalPages)}
        </span>
        <div className="flex items-center gap-2">
          <ActionButton
            type="button"
            variant="secondary"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
            className="min-h-9 px-3 text-xs"
          >
            Sebelumnya
          </ActionButton>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
            className="min-h-9 px-3 text-xs"
          >
            Berikutnya
          </ActionButton>
        </div>
      </div>
    </SurfaceCard>
  );
}
