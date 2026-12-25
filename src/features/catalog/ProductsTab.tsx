"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  MoneyText,
  SafeRichHtml,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  deleteProduct,
  listProducts,
  type FulfillmentMode,
  type ProductDto,
} from "@/lib/f3-api";

const MODE_LABELS: Record<FulfillmentMode, string> = {
  HYBRID: "Hybrid (Ready + PO)",
  MADE_TO_STOCK: "Ready Stock",
  MADE_TO_ORDER_PO: "Pre-Order",
};

export function ProductsTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<ProductDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const prodsQuery = useQuery({
    queryKey: ["tenant", "products", auth.tenantId],
    queryFn: () => listProducts(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteProduct(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Produk & seluruh variannya berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus produk.",
      });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          Daftar produk, varian SKU, harga jual, dan peringatan margin erosi.
        </p>
        <Link
          href="/catalog/products/create"
          className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)]"
        >
          + Tambah Produk + Resep
        </Link>
      </div>

      {feedback ? (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {prodsQuery.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {prodsQuery.isError ? <ErrorState message={prodsQuery.error.message} onRetry={() => void prodsQuery.refetch()} /> : null}
      {!prodsQuery.isLoading && !prodsQuery.isError && (prodsQuery.data?.data.length ?? 0) === 0 ? (
        <EmptyState
          title="Belum ada produk"
          description="Klik + Tambah Produk + Resep untuk membuat produk beserta varian dan resep awalnya."
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {(prodsQuery.data?.data ?? []).map((p) => (
          <SurfaceCard key={p.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{p.name}</h3>
                <p className="font-mono text-xs text-[var(--text-muted)]">/{p.slug}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <StatusBadge label={p.is_published_storefront ? "Aktif" : "Draf"} tone={p.is_published_storefront ? "success" : "neutral"} dot />
                <button
                  type="button"
                  onClick={() => setDeleteTarget(p)}
                  title="Hapus produk"
                  aria-label="Hapus produk"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            {p.description ? (
              <SafeRichHtml html={p.description} className="mt-2 text-xs text-[var(--text-muted)]" />
            ) : null}
            <div className="mt-3 space-y-2">
              {p.variants.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono font-semibold">{v.sku_code}</span> — {v.name} ({MODE_LABELS[v.product_fulfillment_mode] ?? v.product_fulfillment_mode})
                  </div>
                  <div className="flex items-center gap-2">
                    <MoneyText value={v.selling_price} />
                    {v.live_hpp_murni_low ? (
                      <span className="text-[var(--text-muted)]">HPP: <MoneyText value={v.live_hpp_murni_low} /></span>
                    ) : null}
                    {v.is_margin_eroded ? <StatusBadge label="Margin Erosi" tone="danger" dot /> : null}
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Produk "${deleteTarget?.name ?? ""}"?`}
        description="Produk dan seluruh variannya akan dinonaktifkan secara aman (soft-delete) tanpa menghapus histori pesanan."
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
