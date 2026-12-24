"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  CraftSelect,
  ErrorState,
  MoneyText,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
  type StatusTone,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import {
  createInventoryItem,
  deleteInventoryItem,
  listInventoryItems,
  updateInventoryItem,
  type InventoryItemDto,
  type InventoryItemType,
  type MasterRefItem,
} from "@/lib/f3-api";

type ItemRow = InventoryItemDto & Record<string, unknown>;

const ITEM_TYPE_META: Record<InventoryItemType, { label: string; tone: StatusTone }> = {
  RAW_MATERIAL: { label: "Bahan Baku", tone: "info" },
  PACKAGING: { label: "Kemasan", tone: "neutral" },
  SUB_RECIPE: { label: "Sub-Resep", tone: "warning" },
  FINISHED_GOOD: { label: "Produk Jadi", tone: "success" },
};

const ITEM_TYPE_OPTIONS = (Object.keys(ITEM_TYPE_META) as InventoryItemType[]).map((key) => ({
  value: key,
  label: ITEM_TYPE_META[key].label,
}));

export function InventoryItemsTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [filterType, setFilterType] = useState<InventoryItemType | "">("");
  const [editingItem, setEditingItem] = useState<InventoryItemDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItemDto | null>(null);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [itemType, setItemType] = useState<InventoryItemType>("RAW_MATERIAL");
  const [categoryId, setCategoryId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [subGroup, setSubGroup] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const resetForm = () => {
    setEditingItem(null);
    setSku("");
    setName("");
    setUnitCost("");
    setSubGroup("");
  };

  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, filterType],
    queryFn: () => listInventoryItems(auth, filterType),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const catsQuery = useQuery({
    queryKey: ["tenant", "masters", "categories", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/categories?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const unitsQuery = useQuery({
    queryKey: ["tenant", "masters", "units", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        sku_code: sku.trim(),
        name: name.trim(),
        item_type: itemType,
        category_id: categoryId || catsQuery.data?.data[0]?.id || "",
        base_unit_id: unitId || unitsQuery.data?.data[0]?.id || "",
        reference_unit_cost: unitCost.trim() || "0",
        pack_size_base_qty: editingItem?.pack_size_base_qty ?? "1",
        min_stock_alert: editingItem?.min_stock_alert ?? "0",
        default_shelf_life_days: editingItem?.default_shelf_life_days ?? null,
        purchase_unit_id: editingItem?.purchase_unit_id ?? null,
        default_storage_location_id: editingItem?.default_storage_location_id ?? null,
        substitution_group: subGroup.trim() || null,
      };
      return editingItem
        ? updateInventoryItem(auth, editingItem.id, payload)
        : createInventoryItem(auth, payload);
    },
    onSuccess: () => {
      const wasEditing = Boolean(editingItem);
      resetForm();
      setFeedback({
        kind: "success",
        text: wasEditing
          ? "Item persediaan berhasil diperbarui."
          : "Item persediaan berhasil ditambahkan.",
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan item.",
      }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteInventoryItem(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Item persediaan dihapus." });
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

      <SurfaceCard className={editingItem ? "border-[var(--primary)]/45" : ""}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text)]">
            {editingItem ? "Edit Bahan / Kemasan / Sub-Resep" : "Tambah Bahan / Kemasan / Sub-Resep"}
          </h2>
          {editingItem ? (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]"
            >
              Batal Edit
            </button>
          ) : null}
        </div>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setFeedback(null);
            saveMut.mutate();
          }}
          className="mt-3 grid gap-3 md:grid-cols-4 md:items-end"
        >
          <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Kode SKU (mis. BHN-01)" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama item" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          <CraftSelect
            id="inv-item-type"
            value={itemType}
            onChange={(v) => setItemType(v as InventoryItemType)}
            options={ITEM_TYPE_OPTIONS}
          />
          <input value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Biaya / unit dasar (Rp)" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
          <CraftSelect
            id="inv-item-cat"
            value={categoryId || catsQuery.data?.data[0]?.id || ""}
            onChange={setCategoryId}
            placeholder="Pilih kategori"
            options={(catsQuery.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <CraftSelect
            id="inv-item-unit"
            value={unitId || unitsQuery.data?.data[0]?.id || ""}
            onChange={setUnitId}
            placeholder="Pilih satuan"
            options={(unitsQuery.data?.data ?? []).map((u) => ({
              value: u.id,
              label: u.code ? `${u.code} — ${u.name}` : u.name,
            }))}
          />
          <input value={subGroup} onChange={(e) => setSubGroup(e.target.value)} placeholder="Grup Substitusi (opsional)" className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
          <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10">
            {saveMut.isPending ? "Menyimpan..." : editingItem ? "Simpan Perubahan" : "+ Simpan Item"}
          </ActionButton>
        </form>
        {feedback ? (
          <div
            className={`mt-3 rounded-xl border px-3 py-2 text-xs font-medium ${
              feedback.kind === "error"
                ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]"
                : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}
      </SurfaceCard>

      {catsQuery.isError ? <ErrorState message={catsQuery.error.message} onRetry={() => void catsQuery.refetch()} /> : null}
      {unitsQuery.isError ? <ErrorState message={unitsQuery.error.message} onRetry={() => void unitsQuery.refetch()} /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}

      <CraftTable<ItemRow>
        tableId="tenant-inventory-items"
        tier="enterprise"
        language="id"
        data={items as ItemRow[]}
        isLoading={itemsQuery.isLoading}
        searchPlaceholder="Cari SKU, nama item, atau grup substitusi..."
        emptyMessage="Belum ada item persediaan."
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
              <div>
                <p className="text-xs font-semibold text-[var(--text)]">{row.name}</p>
                {row.substitution_group ? (
                  <p className="text-[11px] text-[var(--text-muted)]">Substitusi: {row.substitution_group}</p>
                ) : null}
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
            onEdit={() => {
              setEditingItem(row);
              setSku(row.sku_code);
              setName(row.name);
              setItemType(row.item_type);
              setCategoryId(row.category_id);
              setUnitId(row.base_unit_id);
              setUnitCost(String(row.reference_unit_cost ?? "0"));
              setSubGroup(row.substitution_group ?? "");
              setFeedback(null);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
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
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
