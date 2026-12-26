"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  type StatusTone,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  deleteInventoryItem,
  listInventoryItems,
  type InventoryItemDto,
  type InventoryItemType,
} from "@/lib/f3-api";

type ItemRow = InventoryItemDto & Record<string, unknown>;

const ITEM_TYPE_META: Record<InventoryItemType, { label: string; tone: StatusTone }> = {
  RAW_MATERIAL: { label: "Bahan Baku", tone: "info" },
  PACKAGING: { label: "Kemasan", tone: "neutral" },
  SUB_RECIPE: { label: "Sub-Resep", tone: "warning" },
  FINISHED_GOOD: { label: "Produk Jadi", tone: "success" },
};

export function InventoryItemsTab({ auth }: { auth: TenantAuthOptions }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [filterType, setFilterType] = useState<InventoryItemType | "">("");
  const [deleteTarget, setDeleteTarget] = useState<InventoryItemDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, filterType],
    queryFn: () => listInventoryItems(auth, filterType),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteInventoryItem(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Item persediaan berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus item.",
      });
    },
  });

  const items = itemsQuery.data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          Daftar bahan baku, kemasan, sub-resep, dan produk jadi tersinkronisasi dengan database.
        </p>
        <Link
          href="/catalog/items/create"
          className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)]"
        >
          + Tambah Item
        </Link>
      </div>

      <ContextualGuideBanner
        compact
        storageKey="catalog-items"
        defaultOpen={false}
        title="Panduan Bahan, Kemasan & Biaya Acuan"
        summary="Item persediaan menjadi fondasi resep, pembelian, dan kalkulasi HPP. Item yang masih dipakai varian, resep, modifier, atau lot bersisa > 0 dilindungi agar tidak dapat dihapus (409)."
        items={[
          { term: "Bahan Baku & Kemasan", description: "Dibeli dari pemasok dan masuk sebagai Lot FEFO." },
          { term: "Sub-Resep & Produk Jadi", description: "Hasil produksi dapur yang tertaut ke resep dan varian jual." },
        ]}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Total Item"
          value={items.length}
          tone="neutral"
          loading={itemsQuery.isLoading}
          active={filterType === ""}
          onClick={() => setFilterType("")}
        />
        <StatCard
          label="Bahan Baku"
          value={items.filter((i) => i.item_type === "RAW_MATERIAL").length}
          tone="info"
          loading={itemsQuery.isLoading}
          active={filterType === "RAW_MATERIAL"}
          onClick={() => setFilterType((p) => (p === "RAW_MATERIAL" ? "" : "RAW_MATERIAL"))}
        />
        <StatCard
          label="Sub-Resep"
          value={items.filter((i) => i.item_type === "SUB_RECIPE").length}
          tone="warning"
          loading={itemsQuery.isLoading}
          active={filterType === "SUB_RECIPE"}
          onClick={() => setFilterType((p) => (p === "SUB_RECIPE" ? "" : "SUB_RECIPE"))}
        />
        <StatCard
          label="Kemasan & Produk Jadi"
          value={items.filter((i) => i.item_type === "PACKAGING" || i.item_type === "FINISHED_GOOD").length}
          tone="success"
          loading={itemsQuery.isLoading}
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

      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}

      <CraftTable<ItemRow>
        tableId="tenant-inventory-items"
        tier="enterprise"
        language="id"
        data={items as ItemRow[]}
        isLoading={itemsQuery.isLoading}
        searchPlaceholder="Cari SKU, nama item, atau grup substitusi..."
        emptyMessage="Belum ada item persediaan. Klik + Tambah Item untuk memulai."
        enableExport
        exportFilename="craftelist-inventory-items"
        enableColumnToggle
        onRefresh={() => void itemsQuery.refetch()}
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
            render: (_v, row) => (
              <div className="flex items-center gap-2.5">
                <ItemThumbnail src={row.image_url} alt={row.name} itemType={row.item_type} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text)]">{row.name}</p>
                  {row.substitution_group ? (
                    <p className="truncate text-[11px] text-[var(--text-muted)]">Substitusi: {row.substitution_group}</p>
                  ) : null}
                </div>
              </div>
            ),
          },
          {
            key: "item_type",
            label_id: "Jenis",
            label_en: "Type",
            sortable: true,
            filterType: "select",
            render: (v) => {
              const key = String(v) as InventoryItemType;
              const meta = ITEM_TYPE_META[key] ?? { label: String(v), tone: "neutral" as StatusTone };
              return <StatusBadge label={meta.label} tone={meta.tone} dot />;
            },
          },
          {
            key: "reference_unit_cost",
            label_id: "Biaya / Unit",
            label_en: "Unit Cost",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={() => router.push(`/catalog/items/${row.id}/edit`)}
            editLabel="Edit item"
            onDelete={() => setDeleteTarget(row)}
            deleteLabel="Hapus item"
            deleteDisabled={delMut.isPending}
          />
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Item "${deleteTarget?.name ?? ""}"?`}
        description="Item akan dinonaktifkan secara aman (soft-delete) tanpa menghapus histori stok dan resep."
        confirmLabel="Hapus"
        danger
        loading={delMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
