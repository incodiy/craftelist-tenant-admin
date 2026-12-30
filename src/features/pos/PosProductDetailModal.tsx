"use client";

import { useEffect, useState } from "react";
import {
  ActionButton,
  Clock,
  DetailDrawer,
  ItemThumbnail,
  Package,
  SafeRichHtml,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { ProductDto, ProductVariantDto } from "@/lib/f3-api";
import { loadProductModifierGroups, type ProductModifierGroupWithItems } from "@/lib/pos-api";
import {
  formatDecimalRupiah,
  formatQtyBadge,
  parseDecimalToScaled,
} from "./pos-utils";

export function PosProductDetailModal({
  open,
  auth,
  product,
  orderType,
  onClose,
  onPickVariant,
}: {
  open: boolean;
  auth: TenantAuthOptions;
  product: ProductDto | null;
  orderType: "WALK_IN" | "PRE_ORDER";
  onClose: () => void;
  onPickVariant: (product: ProductDto, variant: ProductVariantDto, groups: ProductModifierGroupWithItems[]) => void;
}) {
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [modGroups, setModGroups] = useState<ProductModifierGroupWithItems[]>([]);
  const [loadingMods, setLoadingMods] = useState(false);
  const [modError, setModError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !product) return;
    const firstActive = product.variants.find((v) => v.is_active) ?? product.variants[0];
    setSelectedVariantId(firstActive?.id ?? "");
    let cancelled = false;
    setLoadingMods(true);
    setModError(null);
    loadProductModifierGroups(auth, product.id)
      .then((res) => {
        if (!cancelled) setModGroups(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setModGroups([]);
          setModError(err instanceof Error ? err.message : "Gagal memuat opsi modifier produk.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMods(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, product, auth]);

  if (!product) return null;
  const variant = product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const hasStockInfo = variant?.available_qty !== undefined && variant?.available_qty !== null;
  const stockQty = variant ? parseDecimalToScaled(variant.available_qty) : BigInt(0);
  const outOfStock = orderType === "WALK_IN" && hasStockInfo && stockQty <= BigInt(0);

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-2xl"
      title={product.name}
      subtitle="Detail produk, deskripsi, stok cabang aktif, dan pilihan varian"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
          <ActionButton
            type="button"
            disabled={!variant || outOfStock || loadingMods || Boolean(modError)}
            onClick={() => variant && onPickVariant(product, variant, modGroups)}
          >
            {outOfStock
              ? "Stok Habis"
              : modGroups.length > 0
                ? "Pilih Opsi / Tambah"
                : "+ Tambah ke Keranjang"}
          </ActionButton>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
        <div className="space-y-2">
          <ItemThumbnail
            src={product.image_public_url}
            alt={product.name}
            size="lg"
            itemType="FINISHED_GOOD"
          />
          <div className="flex flex-wrap gap-1.5">
            {product.is_ready_stock_enabled ? <StatusBadge label="Ready Stock" tone="success" /> : null}
            {product.is_preorder_enabled ? <StatusBadge label="Pre-Order" tone="warning" /> : null}
          </div>
        </div>

        <div className="space-y-3">
          {product.description ? (
            <SafeRichHtml
              html={product.description}
              className="prose prose-sm max-w-none rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs leading-relaxed text-[var(--text)]"
            />
          ) : (
            <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-xs text-[var(--text-muted)]">
              Belum ada deskripsi produk. Tambahkan deskripsi melalui menu Bahan &amp; Katalog.
            </p>
          )}

          <div className="space-y-1.5">
            {modError ? (
              <p className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
                {modError}
              </p>
            ) : null}
            <div className="text-xs font-semibold text-[var(--text)]">Pilih Varian</div>
            <div className="grid gap-2">
              {product.variants.map((v) => {
                const active = v.id === variant?.id;
                const vQty = parseDecimalToScaled(v.available_qty);
                const emptyStock = orderType === "WALK_IN" && v.available_qty !== undefined && vQty <= BigInt(0);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)]/10"
                        : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-[var(--text-muted)]">{v.sku_code}</span>
                        <span className="font-semibold text-[var(--text)]">{v.name}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Package className="h-3 w-3" />
                          {v.available_qty !== undefined
                            ? emptyStock
                              ? "Stok habis"
                              : `Stok ${formatQtyBadge(v.available_qty)}`
                            : "Stok mengikuti cabang"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {(v.prep_time_minutes ?? 0) > 0 ? `±${v.prep_time_minutes} mnt` : "Siap saji"}
                        </span>
                        {v.has_expiring_soon ? <StatusBadge label="≤7 Hari" tone="warning" /> : null}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-[var(--primary)] tabular-nums">
                      {formatDecimalRupiah(v.selling_price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {loadingMods ? (
            <p className="text-[11px] text-[var(--text-muted)]">Memuat opsi tambahan / modifier...</p>
          ) : modGroups.length > 0 ? (
            <p className="text-[11px] text-[var(--text-muted)]">
              Produk ini memiliki {modGroups.length} grup modifier ({modGroups.map((g) => g.name).join(", ")}).
            </p>
          ) : null}
        </div>
      </div>
    </DetailDrawer>
  );
}
