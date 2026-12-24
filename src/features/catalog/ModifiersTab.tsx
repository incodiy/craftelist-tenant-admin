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
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  createModifier,
  createModifierGroup,
  deleteModifier,
  listInventoryItems,
  listModifierGroups,
  listModifiers,
  updateModifier,
  type DeductionTrigger,
  type ModifierDto,
  type SelectionMode,
} from "@/lib/f3-api";

type ModifierRow = ModifierDto & Record<string, unknown>;

const MODE_OPTIONS = [
  { value: "SINGLE", label: "Pilih Satu" },
  { value: "MULTI", label: "Pilih Banyak" },
];

const TRIGGER_OPTIONS = [
  { value: "ON_PRODUCTION", label: "Saat Produksi" },
  { value: "ON_SALE_FULFILLMENT", label: "Saat Penjualan" },
];

const TRIGGER_LABELS: Record<string, string> = {
  ON_PRODUCTION: "Saat Produksi",
  ON_SALE_FULFILLMENT: "Saat Penjualan",
};

export function ModifiersTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [gName, setGName] = useState("");
  const [mode, setMode] = useState<SelectionMode>("MULTI");
  const [editingModId, setEditingModId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ModifierDto | null>(null);
  const [mGroup, setMGroup] = useState("");
  const [mName, setMName] = useState("");
  const [priceDelta, setPriceDelta] = useState("0");
  const [linkItem, setLinkItem] = useState("");
  const [linkQty, setLinkQty] = useState("");
  const [trigger, setTrigger] = useState<DeductionTrigger | "">("");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const resetModForm = () => {
    setEditingModId(null);
    setMName("");
    setPriceDelta("0");
    setLinkItem("");
    setLinkQty("");
    setTrigger("");
  };

  const groupsQuery = useQuery({
    queryKey: ["tenant", "modifier-groups", auth.tenantId],
    queryFn: () => listModifierGroups(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const modsQuery = useQuery({
    queryKey: ["tenant", "modifiers", auth.tenantId],
    queryFn: () => listModifiers(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", auth.tenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const addGroupMut = useMutation({
    mutationFn: () =>
      createModifierGroup(auth, {
        name: gName.trim(),
        selection_mode: mode,
        min_select: 0,
        max_select: mode === "SINGLE" ? 1 : 5,
        is_required: false,
      }),
    onSuccess: () => {
      setGName("");
      setFeedback({ kind: "success", text: "Grup modifier berhasil dibuat." });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifier-groups"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal membuat grup.",
      }),
  });

  const addModMut = useMutation({
    mutationFn: () => {
      const payload = {
        modifier_group_id: mGroup || groupsQuery.data?.data[0]?.id || "",
        name: mName.trim(),
        price_delta: priceDelta.trim() || "0",
        linked_inventory_item_id: linkItem || null,
        linked_qty_base: linkItem ? linkQty.trim() : null,
        deduction_trigger: linkItem ? trigger || null : null,
      };
      return editingModId
        ? updateModifier(auth, editingModId, payload)
        : createModifier(auth, payload);
    },
    onSuccess: () => {
      const wasEditing = Boolean(editingModId);
      resetModForm();
      setFeedback({
        kind: "success",
        text: wasEditing ? "Modifier berhasil diperbarui." : "Modifier berhasil ditambahkan.",
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan modifier.",
      }),
  });

  const delModMut = useMutation({
    mutationFn: (id: string) => deleteModifier(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Modifier berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus modifier.",
      });
    },
  });

  const modifiers = modsQuery.data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text)]">Tambah Grup Modifier</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setFeedback(null);
              addGroupMut.mutate();
            }}
            className="flex flex-wrap items-end gap-2"
          >
            <input value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Nama grup (mis. Topping Ekstra)" required className="min-h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            <CraftSelect value={mode} onChange={(v) => setMode(v as SelectionMode)} className="w-36" options={MODE_OPTIONS} />
            <ActionButton type="submit" disabled={addGroupMut.isPending} className="min-h-10">+ Tambah Grup</ActionButton>
          </form>
        </SurfaceCard>

        <SurfaceCard className={`space-y-3 ${editingModId ? "border-[var(--primary)]/45" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--text)]">
              {editingModId ? "Edit Opsi Modifier" : "Tambah Opsi Modifier"}
            </h2>
            {editingModId ? (
              <button
                type="button"
                onClick={resetModForm}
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
              addModMut.mutate();
            }}
            className="grid gap-2.5 sm:grid-cols-2"
          >
            <CraftSelect
              value={mGroup || groupsQuery.data?.data[0]?.id || ""}
              onChange={setMGroup}
              placeholder="Pilih grup"
              options={(groupsQuery.data?.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
            />
            <input value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Nama modifier" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            <input value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} placeholder="Tambahan harga (Rp)" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
            <CraftSelect
              value={linkItem}
              onChange={setLinkItem}
              placeholder="Tanpa tautan stok"
              options={[
                { value: "", label: "Tanpa tautan stok" },
                ...(itemsQuery.data?.data ?? []).map((i) => ({ value: i.id, label: `${i.sku_code} — ${i.name}` })),
              ]}
            />
            {linkItem ? (
              <>
                <input value={linkQty} onChange={(e) => setLinkQty(e.target.value)} placeholder="Qty potong stok (>0)" required className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
                <CraftSelect
                  value={trigger}
                  onChange={(v) => setTrigger(v as DeductionTrigger)}
                  placeholder="Waktu potong stok"
                  options={TRIGGER_OPTIONS}
                />
              </>
            ) : null}
            <ActionButton type="submit" disabled={addModMut.isPending || (groupsQuery.data?.data.length ?? 0) === 0} className="min-h-10 sm:col-span-2">
              {addModMut.isPending ? "Menyimpan..." : editingModId ? "Simpan Perubahan" : "Simpan Modifier"}
            </ActionButton>
          </form>
        </SurfaceCard>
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

      {groupsQuery.isError ? <ErrorState message={groupsQuery.error.message} onRetry={() => void groupsQuery.refetch()} /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}
      {modsQuery.isError ? <ErrorState message={modsQuery.error.message} onRetry={() => void modsQuery.refetch()} /> : null}

      <CraftTable<ModifierRow>
        tableId="tenant-modifiers-table"
        tier="enterprise"
        language="id"
        data={modifiers as ModifierRow[]}
        isLoading={modsQuery.isLoading}
        searchPlaceholder="Cari nama modifier..."
        emptyMessage="Belum ada modifier. Buat grup modifier lalu tambahkan opsi tambahan."
        enableColumnToggle
        onRefresh={() => void modsQuery.refetch()}
        columns={[
          {
            key: "name",
            label_id: "Nama Opsi",
            label_en: "Option Name",
            sortable: true,
            render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span>,
          },
          {
            key: "deduction_trigger",
            label_id: "Pemotongan Stok",
            label_en: "Stock Trigger",
            sortable: true,
            render: (v) => {
              const key = v ? String(v) : "";
              return (
                <StatusBadge
                  label={key ? (TRIGGER_LABELS[key] ?? key) : "Tanpa Potong Stok"}
                  tone={key ? "success" : "neutral"}
                  dot={Boolean(key)}
                />
              );
            },
          },
          {
            key: "linked_qty_base",
            label_id: "Qty Potong",
            label_en: "Qty",
            align: "right",
            render: (v) => <span className="font-mono text-xs tabular-nums">{v ? String(v) : "—"}</span>,
          },
          {
            key: "price_delta",
            label_id: "Tambahan Harga",
            label_en: "Price Delta",
            align: "right",
            sortable: true,
            render: (v) => <MoneyText value={String(v ?? "0")} />,
          },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={() => {
              setEditingModId(row.id);
              setMGroup(row.modifier_group_id);
              setMName(row.name);
              setPriceDelta(String(row.price_delta ?? "0"));
              setLinkItem(row.linked_inventory_item_id ?? "");
              setLinkQty(row.linked_qty_base ? String(row.linked_qty_base) : "");
              setTrigger(row.deduction_trigger ?? "");
              setFeedback(null);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            editLabel="Edit modifier"
            onDelete={() => setDeleteTarget(row)}
            deleteLabel="Hapus modifier"
            deleteDisabled={delModMut.isPending}
          />
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Modifier "${deleteTarget?.name ?? ""}"?`}
        description="Opsi modifier akan dinonaktifkan secara aman tanpa menghapus histori pesanan."
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delModMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
