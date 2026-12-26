"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ConfirmDialog,
  ContextualGuideBanner,
  ErrorState,
  ItemThumbnail,
  MoneyText,
  RowActions,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { deleteProduct, listProducts, type ProductDto } from "@/lib/f3-api";
import { getMinVariantPrice } from "./catalog-utils";

type ProductRow = ProductDto & Record<string, unknown>;

export function ProductsTab({ auth }: { auth: TenantAuthOptions }) {
  const router = useRouter();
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

  const products = prodsQuery.data?.data ?? [];
  const publishedCount = useMemo(
    () => products.filter((p) => p.is_published_storefront).length,
    [products],
  );
  const marginErodedCount = useMemo(
    () => products.filter((p) => p.variants.some((v) => v.is_margin_eroded)).length,
    [products],
  );
  const totalVariants = useMemo(
    () => products.reduce((sum, p) => sum + p.variants.length, 0),
    [products],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          Daftar produk, varian SKU, harga jual minimum, dan deteksi dini margin erosi.
        </p>
        <Link
          href="/catalog/products/create"
          className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)]"
        >
          + Tambah Produk + Resep
        </Link>
      </div>

      <ContextualGuideBanner
        compact
        storageKey="catalog-products"
        defaultOpen={false}
        title="Panduan Produk, Varian & Storefront"
        summary="Klik ikon pensil untuk mengedit foto, deskripsi rich-text, status publikasi etalase, menambah/mengubah varian SKU, serta menautkan grup modifier ke toko online."
        items={[
          { term: "Margin Erosi", description: "Ditandai otomatis saat harga jual lebih rendah dari HPP simulasi aktif." },
          { term: "Storefront Publik", description: "Hanya produk berstatus Tayang yang muncul di etalase pelanggan." },
        ]}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Total Produk" value={products.length} tone="neutral" loading={prodsQuery.isLoading} />
        <StatCard label="Tayang Etalase" value={publishedCount} tone="success" loading={prodsQuery.isLoading} />
        <StatCard label="Total Varian SKU" value={totalVariants} tone="info" loading={prodsQuery.isLoading} />
        <StatCard
          label="Margin Erosi"
          value={marginErodedCount}
          tone={marginErodedCount > 0 ? "danger" : "success"}
          pulse={marginErodedCount > 0}
          loading={prodsQuery.isLoading}
        />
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

      {prodsQuery.isError ? <ErrorState message={prodsQuery.error.message} onRetry={() => void prodsQuery.refetch()} /> : null}

      <CraftTable<ProductRow>
        tableId="tenant-products-table"
        tier="enterprise"
        language="id"
        data={products as ProductRow[]}
        isLoading={prodsQuery.isLoading}
        searchPlaceholder="Cari nama produk atau slug..."
        emptyMessage="Belum ada produk. Klik + Tambah Produk + Resep untuk memulai."
        enableExport
        exportFilename="craftelist-products"
        enableColumnToggle
        onRowClick={(row) => router.push(`/catalog/products/${row.id}/edit`)}
        onRefresh={() => void prodsQuery.refetch()}
        columns={[
          {
            key: "name",
            label_id: "Produk",
            label_en: "Product",
            sortable: true,
            render: (_v, row) => (
              <div className="flex items-center gap-3">
                <ItemThumbnail src={row.image_public_url} alt={row.name} itemType="FINISHED_GOOD" size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text)]">{row.name}</p>
                  <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">/{row.slug}</p>
                </div>
              </div>
            ),
          },
          {
            key: "variants",
            label_id: "Varian & Margin",
            label_en: "Variants",
            render: (_v, row) => {
              const eroded = row.variants.some((v) => v.is_margin_eroded);
              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs tabular-nums text-[var(--text)]">
                    {row.variants.length} varian
                  </span>
                  {eroded ? <StatusBadge label="Margin Erosi" tone="danger" dot /> : null}
                </div>
              );
            },
          },
          {
            key: "id",
            label_id: "Mulai Dari",
            label_en: "Starting Price",
            align: "right",
            render: (_v, row) => <MoneyText value={getMinVariantPrice(row.variants)} />,
          },
          {
            key: "is_published_storefront",
            label_id: "Status Etalase",
            label_en: "Storefront",
            sortable: true,
            render: (v, row) => (
              <div className="flex flex-wrap items-center gap-1">
                <StatusBadge
                  label={Boolean(v) ? "Tayang" : "Draf"}
                  tone={Boolean(v) ? "success" : "neutral"}
                  dot
                />
                {row.is_preorder_enabled ? <StatusBadge label="PO" tone="warning" /> : null}
                {row.is_ready_stock_enabled ? <StatusBadge label="Ready" tone="info" /> : null}
              </div>
            ),
          },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={() => router.push(`/catalog/products/${row.id}/edit`)}
            editLabel="Edit produk, varian & modifier"
            onDelete={() => setDeleteTarget(row)}
            deleteLabel="Hapus produk"
            deleteDisabled={delMut.isPending}
          />
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Produk "${deleteTarget?.name ?? ""}"?`}
        description="Produk dan seluruh variannya akan dinonaktifkan secara aman jika tidak ada pesanan aktif."
        confirmLabel="Hapus"
        danger
        loading={delMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
