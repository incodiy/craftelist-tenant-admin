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
  RowActions,
  SectionCard,
  StatCard,
  StatusBadge,
  type StatusTone,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  deleteInventoryItem,
  getInventoryItemsSummary,
  listInventoryItemsPage,
  type InventoryItemDto,
  type InventoryItemType,
} from "@/lib/inventory-items-api";
import { formatUnitCostRp } from "@/lib/number-format";
import { ITEM_TYPE_META } from "./catalog-utils";
import { ItemDetailDrawer } from "./ItemDetailDrawer";

type ItemRow = InventoryItemDto & Record<string, unknown>;

const TYPE_CHIPS: ReadonlyArray<{ id: InventoryItemType | ""; label: string }> = [
  { id: "", label: "Semua" },
  { id: "RAW_MATERIAL", label: "Bahan Baku" },
  { id: "PACKAGING", label: "Kemasan" },
  { id: "SUB_RECIPE", label: "Sub-Resep" },
  { id: "FINISHED_GOOD", label: "Produk Jadi" },
];

export function InventoryItemsTab({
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
  const [filterType, setFilterType] = useState<InventoryItemType | "">("");
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [viewTarget, setViewTarget] = useState<InventoryItemDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItemDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchText.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchText]);

  const summaryQ = useQuery({
    queryKey: ["tenant", "inventory-items-summary", auth.tenantId],
    queryFn: () => getInventoryItemsSummary(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, filterType, debouncedSearch, page, perPage],
    queryFn: () =>
      listInventoryItemsPage(auth, {
        page,
        perPage,
        itemType: filterType,
        search: debouncedSearch,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteInventoryItem(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Item persediaan berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items-summary"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus item." });
    },
  });

  const items = itemsQuery.data?.data ?? [];
  const meta = itemsQuery.data?.meta;
  const totalPages = Math.max(1, Math.ceil((meta?.total ?? items.length) / perPage));
  const summary = summaryQ.data?.data;

  return (
    <SplitSidebarLayout
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label="Total Item"
              value={summary?.total ?? 0}
              tone="neutral"
              loading={summaryQ.isLoading}
              active={filterType === ""}
              onClick={() => { setFilterType(""); setPage(1); }}
            />
            <StatCard
              label="Bahan Baku"
              value={summary?.raw_material ?? 0}
              tone="info"
              loading={summaryQ.isLoading}
              active={filterType === "RAW_MATERIAL"}
              onClick={() => { setFilterType((p) => (p === "RAW_MATERIAL" ? "" : "RAW_MATERIAL")); setPage(1); }}
            />
            <StatCard
              label="Sub-Resep"
              value={summary?.sub_recipe ?? 0}
              tone="warning"
              loading={summaryQ.isLoading}
              active={filterType === "SUB_RECIPE"}
              onClick={() => { setFilterType((p) => (p === "SUB_RECIPE" ? "" : "SUB_RECIPE")); setPage(1); }}
            />
            <StatCard
              label="Kemasan"
              value={summary?.packaging ?? 0}
              tone="neutral"
              loading={summaryQ.isLoading}
              active={filterType === "PACKAGING"}
              onClick={() => { setFilterType((p) => (p === "PACKAGING" ? "" : "PACKAGING")); setPage(1); }}
            />
            <div className="col-span-2">
              <StatCard
                compact
                label="Produk Jadi"
                value={summary?.finished_good ?? 0}
                tone="success"
                loading={summaryQ.isLoading}
                active={filterType === "FINISHED_GOOD"}
                onClick={() => { setFilterType((p) => (p === "FINISHED_GOOD" ? "" : "FINISHED_GOOD")); setPage(1); }}
              />
            </div>
          </div>

          <ContextualGuideBanner
            compact
            storageKey="catalog-items"
            defaultOpen={(summary?.total ?? 0) === 0}
            title="Panduan Bahan, Kemasan & Biaya Acuan"
            summary="Item yang masih dipakai varian, resep, modifier, Rencana Produk, PO DRAFT, transfer aktif, atau lot bersisa > 0 dilindungi (409)."
            items={[
              { term: "Bahan Baku & Kemasan", description: "Dibeli dari pemasok dan masuk sebagai Lot FEFO." },
              { term: "Sub-Resep & Produk Jadi", description: "Hasil produksi dapur yang tertaut ke resep dan varian jual." },
            ]}
          />
        </>
      }
    >
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {summaryQ.isError ? <ErrorState message={summaryQ.error.message} onRetry={() => void summaryQ.refetch()} /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {TYPE_CHIPS.map((c) => (
            <button
              key={c.id || "__all__"}
              type="button"
              onClick={() => { setFilterType(c.id); setPage(1); }}
              className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition ${
                filterType === c.id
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
          placeholder="Cari SKU atau nama bahan (server)..."
          className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs sm:w-64"
        />
      </div>

      <SectionCard
        title="Daftar Bahan, Kemasan & Item Persediaan"
        subtitle="Pencarian & paginasi langsung dari database (aman untuk ribuan SKU)."
        aside={<StatusBadge label={`${meta?.total ?? items.length} Item`} tone="neutral" />}
        className="space-y-4"
      >
        <CraftTable<ItemRow>
          tableId="tenant-inventory-items"
          tier="enterprise"
          language="id"
          data={items as ItemRow[]}
          isLoading={itemsQuery.isLoading}
          searchPlaceholder="Filter cepat halaman ini..."
          emptyMessage="Belum ada item persediaan yang cocok."
          enableExport
          exportFilename="craftelist-inventory-items"
          enableColumnToggle
          onRowClick={(row) => setViewTarget(row)}
          onDuplicateRow={
            canManageCatalog ? (row) => router.push(`/catalog/items/create?duplicate=${row.id}`) : undefined
          }
          onRefresh={() => { void itemsQuery.refetch(); void summaryQ.refetch(); }}
          columns={[
            {
              key: "sku_code",
              label_id: "SKU",
              label_en: "SKU",
              sortable: true,
              render: (v) => <span className="font-mono text-xs font-bold text-[var(--primary)]">{String(v)}</span>,
            },
            {
              key: "name",
              label_id: "Nama Item",
              label_en: "Name",
              sortable: true,
              render: (_v, row) => {
                const groups = row.substitution_groups ?? [];
                return (
                  <div className="flex items-center gap-2.5">
                    <ItemThumbnail src={row.image_url} alt={row.name} itemType={row.item_type} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text)]">{row.name}</p>
                      {groups.length > 0 ? (
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          Substitusi: {groups[0].name}{groups.length > 1 ? ` +${groups.length - 1}` : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              },
            },
            {
              key: "item_type",
              label_id: "Jenis",
              label_en: "Type",
              sortable: true,
              render: (v) => {
                const key = String(v) as InventoryItemType;
                const m = ITEM_TYPE_META[key] ?? { label: String(v), tone: "neutral" as StatusTone };
                return <StatusBadge label={m.label} tone={m.tone} dot />;
              },
            },
            {
              key: "reference_unit_cost",
              label_id: "Biaya / Unit",
              label_en: "Unit Cost",
              align: "right",
              sortable: true,
              render: (_v, row) =>
                row.cost_visible && row.reference_unit_cost !== null ? (
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {formatUnitCostRp(row.reference_unit_cost)}/{row.base_unit_code ?? "unit"}
                  </span>
                ) : (
                  <StatusBadge label="Terkunci" tone="neutral" />
                ),
            },
          ]}
          actions={(row) => (
            <RowActions
              onView={() => setViewTarget(row)}
              viewLabel="Lihat detail item"
              onEdit={canManageCatalog ? () => router.push(`/catalog/items/${row.id}/edit`) : undefined}
              editLabel="Edit item"
              onDelete={canManageCatalog ? () => setDeleteTarget(row) : undefined}
              deleteLabel="Hapus item"
              deleteDisabled={delMut.isPending}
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

      <ItemDetailDrawer
        item={viewTarget}
        auth={auth}
        canViewCosts={canViewCosts}
        canManageCatalog={canManageCatalog}
        onClose={() => setViewTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Item "${deleteTarget?.name ?? ""}"?`}
        description="Item akan dinonaktifkan secara aman (soft-delete) bila tidak terhubung ke varian, resep, modifier, Rencana Produk, PO DRAFT, transfer aktif, atau lot stok."
        confirmLabel="Hapus"
        danger
        loading={delMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delMut.mutate(deleteTarget.id)}
      />
    </SplitSidebarLayout>
  );
}
