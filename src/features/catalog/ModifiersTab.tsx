"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  MoneyText,
  RowActions,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import type { TenantAuthOptions } from "@/lib/api-client";
import { deleteModifierGroup, updateModifierGroup } from "@/lib/catalog-api";
import {
  createModifierGroup,
  deleteModifier,
  listModifierGroups,
  listModifiers,
  type ModifierDto,
  type ModifierGroupDto,
  type SelectionMode,
} from "@/lib/f3-api";
import { DEDUCTION_TRIGGER_LABELS, SELECTION_MODE_LABELS } from "./catalog-utils";

type ModifierRow = ModifierDto & Record<string, unknown>;
type GroupRow = ModifierGroupDto & Record<string, unknown>;

const MODE_OPTIONS = [
  { value: "SINGLE", label: "Pilih Satu" },
  { value: "MULTI", label: "Pilih Banyak" },
];

export function ModifiersTab({ auth }: { auth: TenantAuthOptions }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [gName, setGName] = useState("");
  const [mode, setMode] = useState<SelectionMode>("MULTI");
  const [editingGroup, setEditingGroup] = useState<ModifierGroupDto | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<ModifierGroupDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ModifierDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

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

  const saveGroupMut = useMutation({
    mutationFn: () =>
      editingGroup
        ? updateModifierGroup(auth, editingGroup.id, {
            name: gName.trim(),
            selection_mode: mode,
            max_select: mode === "SINGLE" ? 1 : Math.max(editingGroup.max_select, 2),
          })
        : createModifierGroup(auth, {
            name: gName.trim(),
            selection_mode: mode,
            min_select: 0,
            max_select: mode === "SINGLE" ? 1 : 5,
            is_required: false,
          }),
    onSuccess: () => {
      const wasEdit = Boolean(editingGroup);
      setEditingGroup(null);
      setGroupModalOpen(false);
      setGName("");
      setFeedback({
        kind: "success",
        text: wasEdit ? "Grup modifier berhasil diperbarui." : "Grup modifier berhasil dibuat.",
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifier-groups"] });
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan grup." }),
  });

  const delGroupMut = useMutation({
    mutationFn: (id: string) => deleteModifierGroup(auth, id),
    onSuccess: () => {
      setDeleteGroup(null);
      setFeedback({ kind: "success", text: "Grup modifier berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifier-groups"] });
    },
    onError: (err) => {
      setDeleteGroup(null);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus grup." });
    },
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
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus modifier." });
    },
  });

  const groups = useMemo(() => groupsQuery.data?.data ?? [], [groupsQuery.data]);
  const groupNameMap = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);
  const modifiers = modsQuery.data?.data ?? [];

  return (
    <SplitSidebarLayout
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-1">
            <StatCard label="Grup Modifier" value={groups.length} tone="neutral" loading={groupsQuery.isLoading} />
            <StatCard label="Total Opsi Add-On" value={modifiers.length} tone="info" loading={modsQuery.isLoading} />
            <StatCard
              label="Potong Stok Otomatis"
              value={modifiers.filter((m) => Boolean(m.deduction_trigger)).length}
              tone="success"
              loading={modsQuery.isLoading}
            />
          </div>

          <ActionButton
            variant="secondary"
            className="min-h-10 w-full"
            onClick={() => {
              setEditingGroup(null);
              setGName("");
              setMode("MULTI");
              setGroupModalOpen(true);
            }}
          >
            + Tambah Grup Modifier
          </ActionButton>

          <ContextualGuideBanner
            compact
            storageKey="catalog-modifiers"
            defaultOpen
            title="Panduan Grup & Opsi Modifier"
            summary="Tautkan grup modifier ke produk melalui halaman Edit Produk. Grup yang masih memiliki opsi atau tertaut ke produk aktif dilindungi (409)."
            items={[
              { term: "Pilih Satu / Banyak", description: "Mengatur batas pilihan pelanggan pada POS & storefront." },
              { term: "Potong Stok", description: "Opsi add-on dapat memotong bahan baku secara otomatis saat transaksi." },
            ]}
          />
        </>
      }
    >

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
      {modsQuery.isError ? <ErrorState message={modsQuery.error.message} onRetry={() => void modsQuery.refetch()} /> : null}

      <CraftTable<GroupRow>
        tableId="tenant-modifier-groups-table"
        tier="enterprise"
        language="id"
        data={groups as GroupRow[]}
        isLoading={groupsQuery.isLoading}
        searchPlaceholder="Cari nama grup modifier..."
        emptyMessage="Belum ada grup modifier."
        onRefresh={() => void groupsQuery.refetch()}
        columns={[
          { key: "name", label_id: "Grup Modifier", label_en: "Group", sortable: true, render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span> },
          { key: "selection_mode", label_id: "Mode", label_en: "Mode", sortable: true, render: (v) => <StatusBadge label={SELECTION_MODE_LABELS[String(v)] ?? String(v)} tone="info" /> },
          { key: "min_select", label_id: "Min–Maks", label_en: "Min–Max", render: (_v, row) => <span className="font-mono text-xs tabular-nums">{row.min_select}–{row.max_select}{row.is_required ? " (Wajib)" : ""}</span> },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={() => {
              setEditingGroup(row);
              setGName(row.name);
              setMode(row.selection_mode);
              setGroupModalOpen(true);
            }}
            editLabel="Edit grup modifier"
            onDelete={() => setDeleteGroup(row)}
            deleteLabel="Hapus grup modifier"
            deleteDisabled={delGroupMut.isPending}
          />
        )}
      />

      <CraftTable<ModifierRow>
        tableId="tenant-modifiers-table"
        tier="enterprise"
        language="id"
        data={modifiers as ModifierRow[]}
        isLoading={modsQuery.isLoading}
        searchPlaceholder="Cari nama modifier..."
        emptyMessage="Belum ada opsi modifier. Klik + Tambah Opsi Modifier."
        enableColumnToggle
        onRefresh={() => void modsQuery.refetch()}
        columns={[
          { key: "name", label_id: "Nama Opsi", label_en: "Option Name", sortable: true, render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span> },
          { key: "modifier_group_id", label_id: "Grup", label_en: "Group", sortable: true, render: (v) => <span className="text-xs text-[var(--text-muted)]">{groupNameMap.get(String(v)) ?? "-"}</span> },
          {
            key: "deduction_trigger",
            label_id: "Pemotongan Stok",
            label_en: "Stock Trigger",
            sortable: true,
            render: (v) => {
              const key = v ? String(v) : "";
              return <StatusBadge label={key ? (DEDUCTION_TRIGGER_LABELS[key] ?? key) : "Tanpa Potong Stok"} tone={key ? "success" : "neutral"} dot={Boolean(key)} />;
            },
          },
          { key: "linked_qty_base", label_id: "Qty Potong", label_en: "Qty", align: "right", render: (v) => <span className="font-mono text-xs tabular-nums">{v ? String(v) : "—"}</span> },
          { key: "price_delta", label_id: "Tambahan Harga", label_en: "Price Delta", align: "right", sortable: true, render: (v) => <MoneyText value={String(v ?? "0")} /> },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={() => router.push(`/catalog/modifiers/${row.id}/edit`)}
            editLabel="Edit modifier"
            onDelete={() => setDeleteTarget(row)}
            deleteLabel="Hapus modifier"
            deleteDisabled={delModMut.isPending}
          />
        )}
      />

      <DetailDrawer
        open={groupModalOpen}
        onClose={() => {
          setGroupModalOpen(false);
          setEditingGroup(null);
        }}
        variant="modal"
        maxWidthClass="max-w-md"
        title={editingGroup ? `Edit Grup: ${editingGroup.name}` : "Tambah Grup Modifier"}
        subtitle="Kelompokkan opsi add-on (mis. Topping, Ukuran, Level Manis)."
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            setFeedback(null);
            saveGroupMut.mutate();
          }}
          className="space-y-3"
        >
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
            <span>Nama Grup *</span>
            <input
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="mis. Topping Ekstra"
              required
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal"
            />
          </label>
          <CraftSelect
            id="modifier-group-mode"
            label="Mode Pilihan"
            value={mode}
            onChange={(v) => setMode(v as SelectionMode)}
            options={MODE_OPTIONS}
          />
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => {
                setGroupModalOpen(false);
                setEditingGroup(null);
              }}
            >
              Batal
            </ActionButton>
            <ActionButton type="submit" disabled={saveGroupMut.isPending}>
              {saveGroupMut.isPending ? "Menyimpan..." : editingGroup ? "Simpan Grup" : "Tambah Grup"}
            </ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteGroup)}
        title={`Hapus Grup "${deleteGroup?.name ?? ""}"?`}
        description="Grup modifier hanya dapat dihapus jika tidak ada opsi atau tautan produk aktif."
        confirmLabel="Hapus"
        danger
        loading={delGroupMut.isPending}
        onCancel={() => setDeleteGroup(null)}
        onConfirm={() => deleteGroup && delGroupMut.mutate(deleteGroup.id)}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Modifier "${deleteTarget?.name ?? ""}"?`}
        description="Opsi modifier akan dinonaktifkan secara aman tanpa menghapus histori pesanan."
        confirmLabel="Hapus"
        danger
        loading={delModMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delModMut.mutate(deleteTarget.id)}
      />
    </SplitSidebarLayout>
  );
}
