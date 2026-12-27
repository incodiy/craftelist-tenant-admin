"use client";

import dynamic from "next/dynamic";
import { useState, type RefObject } from "react";
import {
  ActionButton,
  AlertTriangle,
  Clock,
  EmptyState,
  Eye,
  InfoTooltip,
  ItemThumbnail,
  Package,
  Plus,
  QrCode,
  Search,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
  X,
} from "@craftelist/ui/primitives";

const CraftBarcodeScannerModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftBarcodeScannerModal),
  { ssr: false },
);
import type { MasterRefItem, ProductDto, ProductVariantDto } from "@/lib/f3-api";
import {
  formatDecimalRupiah,
  formatQtyBadge,
  isWalkInStockExceeded,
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
  onDecrementVariant: (variantId: string) => void;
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
  onDecrementVariant,
  onOpenDetail,
}: PosCatalogGridProps) {
  const [scannerOpen, setScannerOpen] = useState(false);
  const flatCards = products.flatMap((p) =>
    p.variants
      .filter((v) => v.is_active)
      .map((v) => ({ product: p, variant: v })),
  );

  return (
    <SurfaceCard className="space-y-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex min-w-[220px] flex-1 items-center">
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
              placeholder="Cari nama, SKU, atau scan barcode..."
              className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] pl-9 pr-10 text-sm text-[var(--text)] outline-none transition focus:border-[var(--primary)]"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
              <InfoTooltip
                title="Pintasan Pencarian & Barcode"
                content="Tekan F2 untuk fokus cepat ke kotak pencarian. Scan barcode atau ketik SKU lalu tekan Enter untuk langsung menambah item."
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            title="Scan barcode/QR produk lewat kamera atau file gambar"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Scan</span>
          </button>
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
            <SkeletonBlock key={i} className="h-52 w-full rounded-2xl" />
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
            const excerpt = stripHtmlPreview(product.description, 72);
            const atStockLimit = !isOutOfStock && isWalkInStockExceeded(orderType, variant.available_qty, inCart);

            return (
              <div
                key={variant.id}
                role="button"
                tabIndex={isOutOfStock ? -1 : 0}
                aria-disabled={isOutOfStock}
                onClick={() => {
                  if (!isOutOfStock) onQuickAdd(product, variant);
                }}
                onKeyDown={(e) => {
                  if (!isOutOfStock && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onQuickAdd(product, variant);
                  }
                }}
                className={`group flex flex-col justify-between overflow-hidden rounded-2xl border transition select-none ${
                  isOutOfStock
                    ? "cursor-not-allowed border-[var(--border)] bg-[var(--surface-elevated)]/40 opacity-70"
                    : inCart > 0
                      ? "cursor-pointer border-[var(--primary)] bg-[var(--primary)]/5 shadow-sm"
                      : "cursor-pointer border-[var(--border)] bg-[var(--surface-elevated)]/60 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:shadow-md"
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/60 bg-[var(--surface)]/70 px-3 py-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="inline-block rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                      {variant.sku_code}
                    </span>
                    {inCart > 0 ? (
                      <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary-fg)] tabular-nums">
                        {inCart}×
                      </span>
                    ) : null}
                    {variant.has_expiring_soon && !isOutOfStock ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--warning-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning-fg)]">
                        <AlertTriangle className="h-2.5 w-2.5" /> ≤7h
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`Lihat detail ${product.name}`}
                    title="Lihat detail & deskripsi lengkap"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDetail(product);
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-1 items-start justify-between gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--text)]">
                      {product.name} — {variant.name}
                    </div>
                    {excerpt ? (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                        {excerpt}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {orderType === "WALK_IN" && hasStockInfo ? (
                        <StatusBadge
                          label={isOutOfStock ? "Stok Habis" : `Stok ${formatQtyBadge(variant.available_qty)}`}
                          tone={isOutOfStock ? "danger" : stockScaled <= BigInt(50000) ? "warning" : "success"}
                        />
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                          <Package className="h-3 w-3" />
                          {orderType === "PRE_ORDER"
                            ? `Lead ${variant.po_lead_time_hours ?? 0}j · Bobot ${variant.po_quota_weight}`
                            : "Cabang Aktif"}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" />
                        {(variant.prep_time_minutes ?? 0) > 0 ? `±${variant.prep_time_minutes} mnt` : "Siap saji"}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 overflow-hidden rounded-xl border border-[var(--border)]/70">
                    <ItemThumbnail
                      src={product.image_public_url}
                      alt={product.name}
                      size="lg"
                      itemType="FINISHED_GOOD"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/50 px-3 py-2.5">
                  <span className="font-mono text-sm font-bold text-[var(--primary)] tabular-nums">
                    {formatDecimalRupiah(variant.selling_price)}
                  </span>
                  {isOutOfStock ? (
                    <span className="inline-flex min-h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
                      Habis
                    </span>
                  ) : inCart >= 1 ? (
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`Kurangi atau hapus ${product.name} dari keranjang`}
                        title={inCart === 1 ? "Hapus dari keranjang" : "Kurangi 1"}
                        onClick={() => onDecrementVariant(variant.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)] transition hover:opacity-85"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold text-[var(--text)] tabular-nums">
                        {inCart}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah ${product.name}`}
                        title={atStockLimit ? "Batas stok tercapai" : "Tambah 1"}
                        disabled={atStockLimit}
                        onClick={() => onQuickAdd(product, variant)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(product, variant);
                      }}
                      className="min-h-8 rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)]"
                    >
                      + Tambah
                    </button>
                  )}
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

      <CraftBarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        title="Scan Barcode / QR Produk POS"
        onScan={(code) => {
          onSearchChange(code);
          onBarcodeEnter(code);
        }}
      />
    </SurfaceCard>
  );
}
