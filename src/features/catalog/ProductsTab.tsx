"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ConfirmDialog,
  ContextualGuideBanner,
  ErrorState,
  FeedbackBanner,
  ItemThumbnail,
  MoneyText,
  RowActions,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  deleteProduct,
  getProductsSummary,
  listProductsPage,
  type ProductDto,
} from "@/lib/products-api";
import { getMinVariantPrice } from "./catalog-utils";

type ProductRow = ProductDto & Record<string, unknown>;
type ProductChip = "ALL" | "PUBLISHED" | "DRAFT" | "ERODED" | "PO" | "READY";

export function ProductsTab({
  auth,
  canViewCosts,
  canManageCatalog,
}: {
  auth: TenantAuthOptions;
  canViewCosts: boolean;
  canManageCatalog: boolean;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [chip, setChip] = useState<ProductChip>("ALL");
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [deleteTarget, setDeleteTarget] = useState<ProductDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchText.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchText]);

  const summaryQ = useQuery({
    queryKey: ["tenant", "products-summary", auth.tenantId],
    queryFn: () => getProductsSummary(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const prodsQuery = useQuery({
    queryKey: ["tenant", "products", auth.tenantId, chip, debouncedSearch, page, perPage],
    queryFn: () =>
      listProductsPage(auth, {
        page,
        perPage,
        q: debouncedSearch,
        isPublished: chip === "PUBLISHED" ? true : chip === "DRAFT" ? false : undefined,
        hasMarginErosion: chip === "ERODED" ? true : undefined,
        fulfillmentMode: chip === "PO" ? "PRE_ORDER" : chip === "READY" ? "WALK_IN" : undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteProduct(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Produk & seluruh variannya berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products-summary"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus produk." });
    },
  });

  const products = prodsQuery.data?.data ?? [];
  const meta = prodsQuery.data?.meta;
  const totalPages = Math.max(1, Math.ceil((meta?.total ?? products.length) / perPage));
  const summary = summaryQ.data?.data;

  const chips: Array<{ id: ProductChip; label: string }> = [
    { id: "ALL", label: "Semua" },
    { id: "PUBLISHED", label: "Tayang" },
    { id: "DRAFT", label: "Draf" },
    ...(canViewCosts && summary?.cost_visible ? [{ id: "ERODED" as const, label: "Margin Erosi" }] : []),
    { id: "PO", label: "Pre-Order" },
    { id: "READY", label: "Ready Stock" },
  ];

  return (
    <SplitSidebarLayout
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label="Total Produk"
              value={summary?.total ?? 0}
              tone="neutral"
              loading={summaryQ.isLoading}
              active={chip === "ALL"}
              onClick={() => { setChip("ALL"); setPage(1); }}
            />
            <StatCard
              label="Tayang Etalase"
              value={summary?.published ?? 0}
              tone="success"
              loading={summaryQ.isLoading}
              active={chip === "PUBLISHED"}
              onClick={() => { setChip((p) => (p === "PUBLISHED" ? "ALL" : "PUBLISHED")); setPage(1); }}
            />
            <StatCard
              label="Total Varian SKU"
              value={summary?.variants_total ?? 0}
              tone="info"
              loading={summaryQ.isLoading}
            />
            {canViewCosts && summary?.cost_visible ? (
              <StatCard
                label="Margin Erosi"
                value={summary?.margin_eroded ?? 0}
                tone={(summary?.margin_eroded ?? 0) > 0 ? "danger" : "success"}
                pulse={(summary?.margin_eroded ?? 0) > 0}
                loading={summaryQ.isLoading}
                active={chip === "ERODED"}
                onClick={() => { setChip((p) => (p === "ERODED" ? "ALL" : "ERODED")); setPage(1); }}
              />
            ) : (
              <StatCard label="Draf" value={summary?.draft ?? 0} tone="warning" loading={summaryQ.isLoading} active={chip === "DRAFT"} onClick={() => { setChip((p) => (p === "DRAFT" ? "ALL" : "DRAFT")); setPage(1); }} />
            )}
          </div>

          <ContextualGuideBanner
            compact
            storageKey="catalog-products"
            defaultOpen={(summary?.total ?? 0) === 0}
            title="Panduan Produk, Varian & Storefront"
            summary="Klik baris atau ikon pensil untuk mengedit foto, galeri multi-foto tersinkron, varian SKU, serta tautan grup modifier."
            items={[
              { term: "Margin Erosi", description: "Ditandai otomatis saat harga jual ≤ HPP simulasi aktif (SP-06)." },
              { term: "Storefront Publik", description: "Hanya produk Tayang yang tampil di etalase pelanggan." },
            ]}
          />
        </>
      }
    >
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {summaryQ.isError ? <ErrorState message={summaryQ.error.message} onRetry={() => void summaryQ.refetch()} /> : null}
      {prodsQuery.isError ? <ErrorState message={prodsQuery.error.message} onRetry={() => void prodsQuery.refetch()} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { setChip(c.id); setPage(1); }}
              className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition ${
                chip === c.id
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]/50"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Cari produk, slug, atau SKU (server)..."
          className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs sm:w-64"
        />
      </div>

      <SectionCard
        title="Daftar Produk & Varian SKU"
        subtitle="Atur status etalase publik, deteksi margin erosi, dan tautan resep/modifier."
        aside={<StatusBadge label={`${meta?.total ?? products.length} Produk`} tone="neutral" />}
        className="space-y-4"
      >
        <CraftTable<ProductRow>
          tableId="tenant-products-table"
          tier="enterprise"
          language="id"
          data={products as ProductRow[]}
          isLoading={prodsQuery.isLoading}
          searchPlaceholder="Filter cepat halaman ini..."
          emptyMessage="Belum ada produk yang cocok."
          enableExport
          exportFilename="craftelist-products"
          enableColumnToggle
          onRowClick={(row) => router.push(`/catalog/products/${row.id}/edit`)}
          onDuplicateRow={
            canManageCatalog ? (row) => router.push(`/catalog/products/create?duplicate=${row.id}`) : undefined
          }
          onRefresh={() => { void prodsQuery.refetch(); void summaryQ.refetch(); }}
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
                const eroded = canViewCosts && row.variants.some((v) => v.is_margin_eroded);
                return (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs tabular-nums text-[var(--text)]">{row.variants.length} varian</span>
                    {eroded ? <StatusBadge label="Margin Erosi" tone="danger" dot /> : null}
                    {row.source_plan_id ? <StatusBadge label="R&D Studio" tone="info" /> : null}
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
                  <StatusBadge label={Boolean(v) ? "Tayang" : "Draf"} tone={Boolean(v) ? "success" : "neutral"} dot />
                  {row.is_preorder_enabled ? <StatusBadge label="PO" tone="warning" /> : null}
                  {row.is_ready_stock_enabled ? <StatusBadge label="Ready" tone="info" /> : null}
                </div>
              ),
            },
          ]}
          actions={(row) => (
            <RowActions
              onEdit={canManageCatalog ? () => router.push(`/catalog/products/${row.id}/edit`) : undefined}
              editLabel="Edit produk, galeri, varian & modifier"
              onDelete={canManageCatalog ? () => setDeleteTarget(row) : undefined}
              deleteLabel="Hapus produk"
              deleteDisabled={delMut.isPending}
              overflowItems={
                row.source_plan_id
                  ? [
                      {
                        id: "open-source-plan",
                        label: "Buka Rencana R&D",
                        onSelect: () => router.push(`/catalog/plans/${row.source_plan_id}`),
                      },
                    ]
                  : undefined
              }
            />
          )}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <span>Baris per halaman:</span>
            <select
              value={perPage}
              onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold text-[var(--text)]"
            >
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="min-h-8 rounded-lg border border-[var(--border)] px-3 font-semibold disabled:opacity-40">←</button>
            <span className="font-mono tabular-nums">Hal. {page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="min-h-8 rounded-lg border border-[var(--border)] px-3 font-semibold disabled:opacity-40">→</button>
          </div>
        </div>
      </SectionCard>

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
    </SplitSidebarLayout>
  );
}
