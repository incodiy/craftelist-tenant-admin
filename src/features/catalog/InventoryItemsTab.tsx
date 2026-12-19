"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import {
  createInventoryItem,
  deleteInventoryItem,
  listInventoryItems,
  type InventoryItemType,
  type MasterRefItem,
} from "@/lib/f3-api";

const ITEM_TYPES: InventoryItemType[] = [
  "RAW_MATERIAL",
  "PACKAGING",
  "SUB_RECIPE",
  "FINISHED_GOOD",
];

export function InventoryItemsTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [filterType, setFilterType] = useState<InventoryItemType | "">("");
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [itemType, setItemType] = useState<InventoryItemType>("RAW_MATERIAL");
  const [categoryId, setCategoryId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [subGroup, setSubGroup] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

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

  const createMut = useMutation({
    mutationFn: () =>
      createInventoryItem(auth, {
        sku_code: sku.trim(),
        name: name.trim(),
        item_type: itemType,
        category_id: categoryId || catsQuery.data?.data[0]?.id || "",
        base_unit_id: unitId || unitsQuery.data?.data[0]?.id || "",
        reference_unit_cost: unitCost.trim() || "0",
        pack_size_base_qty: "1",
        min_stock_alert: "0",
        substitution_group: subGroup.trim() || null,
      }),
    onSuccess: () => {
      setSku("");
      setName("");
      setUnitCost("");
      setSubGroup("");
      setMsg("Item persediaan berhasil ditambahkan.");
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menyimpan item."),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteInventoryItem(auth, id),
    onSuccess: () => {
      setMsg("Item persediaan dihapus.");
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-items"] });
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : "Gagal menghapus item."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    createMut.mutate();
  }

  return (
    <div className="space-y-5">
      <SurfaceCard>
        <h2 className="text-base font-semibold">Tambah Bahan / Kemasan / Sub-Recipe</h2>
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-4">
          <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Kode SKU (mis. BHN-01)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama item" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <select value={itemType} onChange={(e) => setItemType(e.target.value as InventoryItemType)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {ITEM_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Biaya / unit dasar (Rp)" required className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <select value={categoryId || catsQuery.data?.data[0]?.id || ""} onChange={(e) => setCategoryId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {(catsQuery.data?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select value={unitId || unitsQuery.data?.data[0]?.id || ""} onChange={(e) => setUnitId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm">
            {(unitsQuery.data?.data ?? []).map((u) => (
              <option key={u.id} value={u.id}>{u.code ? `${u.code} — ${u.name}` : u.name}</option>
            ))}
          </select>
          <input value={subGroup} onChange={(e) => setSubGroup(e.target.value)} placeholder="Grup Substitusi (opsional)" className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm" />
          <ActionButton type="submit" disabled={createMut.isPending}>
            {createMut.isPending ? "Menyimpan..." : "Simpan Item"}
          </ActionButton>
        </form>
        {msg ? <p className="mt-3 text-xs font-medium text-[var(--primary)]">{msg}</p> : null}
      </SurfaceCard>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Daftar Item Persediaan</h2>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value as InventoryItemType | "")} aria-label="Filter tipe item" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs">
          <option value="">Semua Tipe</option>
          {ITEM_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {itemsQuery.isLoading ? <SkeletonBlock className="h-32 w-full" /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}
      {!itemsQuery.isLoading && !itemsQuery.isError && (itemsQuery.data?.data.length ?? 0) === 0 ? (
        <EmptyState title="Belum ada item persediaan" description="Tambahkan bahan baku, kemasan, atau sub-recipe terlebih dahulu." />
      ) : null}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(itemsQuery.data?.data ?? []).map((item) => (
          <SurfaceCard key={item.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)]">{item.sku_code}</p>
                <p className="font-semibold">{item.name}</p>
              </div>
              <StatusBadge label={item.item_type} tone={item.item_type === "SUB_RECIPE" ? "warning" : "info"} />
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-[var(--text-muted)]">Biaya / unit:</span>
              <MoneyText value={item.reference_unit_cost} />
            </div>
            {item.substitution_group ? (
              <p className="mt-1 text-xs text-[var(--text-muted)]">Grup substitusi: {item.substitution_group}</p>
            ) : null}
            <div className="mt-3 flex justify-end">
              <ActionButton variant="danger" onClick={() => delMut.mutate(item.id)}>
                Hapus
              </ActionButton>
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
