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
  FeedbackBanner,
  MoneyText,
  RowActions,
  StatCard,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  createModifierGroup,
  deleteModifier,
  deleteModifierGroup,
  getModifiersSummary,
  listModifierGroups,
  listModifiersPage,
  updateModifierGroup,
  type ModifierDto,
  type ModifierGroupDto,
  type SelectionMode,
} from "@/lib/modifiers-api";
import { formatCleanDecimal, formatUnitCostRp } from "@/lib/number-format";
import {
  DEDUCTION_TRIGGER_LABELS,
  SELECTION_MODE_LABELS,
  validateModifierGroupBounds,
} from "./catalog-utils";

type ModifierRow = ModifierDto & Record<string, unknown>;
type GroupRow = ModifierGroupDto & Record<string, unknown>;
type ModFilterChip = "ALL" | "STOCK" | "NO_STOCK";

const MODE_OPTIONS = [
  { value: "SINGLE", label: "Pilih Satu" },
  { value: "MULTI", label: "Pilih Banyak" },
];

export function ModifiersTab({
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
  const [chip, setChip] = useState<ModFilterChip>("ALL");
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [gName, setGName] = useState("");
  const [mode, setMode] = useState<SelectionMode>("MULTI");
  const [minSelect, setMinSelect] = useState("0");
  const [maxSelect, setMaxSelect] = useState("5");
  const [isRequired, setIsRequired] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ModifierGroupDto | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<ModifierGroupDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ModifierDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const summaryQ = useQuery({
    queryKey: ["tenant", "modifiers-summary", auth.tenantId],
    queryFn: () => getModifiersSummary(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const groupsQuery = useQuery({
    queryKey: ["tenant", "modifier-groups", auth.tenantId],
    queryFn: () => listModifierGroups(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const modsQuery = useQuery({
    queryKey: ["tenant", "modifiers", auth.tenantId, chip],
    queryFn: () =>
      listModifiersPage(auth, {
        page: 1,
        perPage: 100,
        stockLinked: chip === "STOCK" ? true : chip === "NO_STOCK" ? false : undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const openGroupModal = (g?: ModifierGroupDto) => {
    setEditingGroup(g ?? null);
    setGName(g?.name ?? "");
    const nextMode = g?.selection_mode ?? "MULTI";
    setMode(nextMode);
    setMinSelect(String(g?.min_select ?? 0));
    setMaxSelect(String(g?.max_select ?? (nextMode === "SINGLE" ? 1 : 5)));
    setIsRequired(g?.is_required ?? false);
    setGroupModalOpen(true);
  };

  const saveGroupMut = useMutation({
    mutationFn: () => {
      const minVal = Math.floor(Number(minSelect) || 0);
      const maxVal = Math.floor(Number(maxSelect) || 0);
      const err = validateModifierGroupBounds(mode, minVal, maxVal);
      if (err) throw new Error(err);
      const payload = {
        name: gName.trim(),
        selection_mode: mode,
        min_select: minVal,
        max_select: maxVal,
        is_required: isRequired,
      };
      return editingGroup
        ? updateModifierGroup(auth, editingGroup.id, payload)
        : createModifierGroup(auth, payload);
    },
    onSuccess: () => {
      const wasEdit = Boolean(editingGroup);
      setEditingGroup(null);
      setGroupModalOpen(false);
      setFeedback({
        kind: "success",
        text: wasEdit ? "Grup modifier berhasil diperbarui." : "Grup modifier berhasil dibuat.",
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifier-groups"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers-summary"] });
    },
    onError: (err) => setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan grup." }),
  });

  const delGroupMut = useMutation({
    mutationFn: (id: string) => deleteModifierGroup(auth, id),
    onSuccess: () => {
      setDeleteGroup(null);
      setFeedback({ kind: "success", text: "Grup modifier berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifier-groups"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers-summary"] });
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
      void qc.invalidateQueries({ queryKey: ["tenant", "modifiers-summary"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus modifier." });
    },
  });

  const groups = useMemo(() => groupsQuery.data?.data ?? [], [groupsQuery.data]);
  const groupNameMap = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);
  const modifiers = modsQuery.data?.data ?? [];
  const summary = summaryQ.data?.data;

  return (
    <SplitSidebarLayout
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-1">
            <StatCard label="Grup Modifier" value={summary?.groups_total ?? 0} tone="neutral" loading={summaryQ.isLoading} />
            <StatCard label="Total Opsi Add-On" value={summary?.modifiers_total ?? 0} tone="info" loading={summaryQ.isLoading} active={chip === "ALL"} onClick={() => setChip("ALL")} />
            <StatCard label="Potong Stok Otomatis" value={summary?.stock_linked_total ?? 0} tone="success" loading={summaryQ.isLoading} active={chip === "STOCK"} onClick={() => setChip((p) => (p === "STOCK" ? "ALL" : "STOCK"))} />
          </div>

          {canManageCatalog ? (
            <ActionButton variant="secondary" className="min-h-10 w-full" onClick={() => openGroupModal()}>
              + Tambah Grup Modifier
            </ActionButton>
          ) : null}

          <ContextualGuideBanner
            compact
            storageKey="catalog-modifiers"
            defaultOpen={(summary?.groups_total ?? 0) === 0}
            title="Panduan Grup & Opsi Modifier"
            summary="Tautkan grup modifier ke produk melalui Edit Produk. Opsi modifier selalu berupa tambahan harga (≥ Rp 0)."
            items={[
              { term: "Min–Maks & Wajib", description: "Mengontrol batas pilihan pelanggan di POS & storefront." },
              { term: "Potong Stok", description: "Opsi add-on dapat memotong lot bahan otomatis saat produksi/penjualan." },
            ]}
          />
        </>
      }
    >
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {summaryQ.isError ? <ErrorState message={summaryQ.error.message} onRetry={() => void summaryQ.refetch()} /> : null}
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
        onRefresh={() => { void groupsQuery.refetch(); void summaryQ.refetch(); }}
        columns={[
          { key: "name", label_id: "Grup Modifier", label_en: "Group", sortable: true, render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span> },
          { key: "selection_mode", label_id: "Mode", label_en: "Mode", sortable: true, render: (v) => <StatusBadge label={SELECTION_MODE_LABELS[String(v)] ?? String(v)} tone="info" /> },
          {
            key: "min_select",
            label_id: "Min–Maks",
            label_en: "Min–Max",
            render: (_v, row) => (
              <span className="font-mono text-xs tabular-nums">
                {row.min_select}–{row.max_select}
                {row.is_required ? " (Wajib)" : ""}
              </span>
            ),
          },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={canManageCatalog ? () => openGroupModal(row) : undefined}
            editLabel="Edit grup modifier"
            onDelete={canManageCatalog ? () => setDeleteGroup(row) : undefined}
            deleteLabel="Hapus grup modifier"
            deleteDisabled={delGroupMut.isPending}
          />
        )}
      />

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "ALL", label: "Semua Opsi" },
            { id: "STOCK", label: "Potong Stok" },
            { id: "NO_STOCK", label: "Tanpa Potong Stok" },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setChip(c.id)}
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

      <CraftTable<ModifierRow>
        tableId="tenant-modifiers-table"
        tier="enterprise"
        language="id"
        data={modifiers as ModifierRow[]}
        isLoading={modsQuery.isLoading}
        searchPlaceholder="Cari nama modifier..."
        emptyMessage="Belum ada opsi modifier yang cocok."
        enableColumnToggle
        onDuplicateRow={
          canManageCatalog ? (row) => router.push(`/catalog/modifiers/create?duplicate=${row.id}`) : undefined
        }
        onRefresh={() => { void modsQuery.refetch(); void summaryQ.refetch(); }}
        columns={[
          { key: "name", label_id: "Nama Opsi", label_en: "Option Name", sortable: true, render: (v) => <span className="text-xs font-semibold text-[var(--text)]">{String(v)}</span> },
          { key: "modifier_group_id", label_id: "Grup", label_en: "Group", sortable: true, render: (v) => <span className="text-xs text-[var(--text-muted)]">{groupNameMap.get(String(v)) ?? "-"}</span> },
          {
            key: "deduction_trigger",
            label_id: "Pemotongan Stok",
            label_en: "Stock Trigger",
            sortable: true,
            render: (v, row) => {
              const key = v ? String(v) : "";
              return (
                <div className="space-y-0.5">
                  <StatusBadge label={key ? (DEDUCTION_TRIGGER_LABELS[key] ?? key) : "Tanpa Potong Stok"} tone={key ? "success" : "neutral"} dot={Boolean(key)} />
                  {row.linked_item_name ? (
                    <p className="text-[10.5px] text-[var(--text-muted)]">
                      {row.linked_item_name}
                      {row.linked_qty_base ? ` (${formatCleanDecimal(row.linked_qty_base, 2)} ${row.linked_unit_code ?? "unit"})` : ""}
                    </p>
                  ) : null}
                </div>
              );
            },
          },
          ...(canViewCosts
            ? [{
                key: "linked_unit_cost",
                label_id: "Estimasi HPP",
                label_en: "Est. Cost",
                align: "right" as const,
                render: (_v: unknown, row: ModifierRow) => {
                  if (!row.linked_unit_cost || !row.linked_qty_base) return <span className="text-xs text-[var(--text-muted)]">—</span>;
                  const est = Number(row.linked_unit_cost) * Number(row.linked_qty_base);
                  return <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">{formatUnitCostRp(est)}</span>;
                },
              }]
            : []),
          { key: "price_delta", label_id: "Tambahan Harga", label_en: "Price Delta", align: "right", sortable: true, render: (v) => <MoneyText value={String(v ?? "0")} /> },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={canManageCatalog ? () => router.push(`/catalog/modifiers/${row.id}/edit`) : undefined}
            editLabel="Edit modifier"
            onDelete={canManageCatalog ? () => setDeleteTarget(row) : undefined}
            deleteLabel="Hapus modifier"
            deleteDisabled={delModMut.isPending}
          />
        )}
      />

      <DetailDrawer
        open={groupModalOpen}
        onClose={() => { setGroupModalOpen(false); setEditingGroup(null); }}
        variant="modal"
        maxWidthClass="max-w-md"
        title={editingGroup ? `Edit Grup: ${editingGroup.name}` : "Tambah Grup Modifier"}
        subtitle="Atur nama kelompok, mode pilihan, serta batas minimal/maksimal pelanggan."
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
            onChange={(v) => {
              const next = v as SelectionMode;
              setMode(next);
              if (next === "SINGLE" && Number(maxSelect) > 1) setMaxSelect("1");
              if (next === "MULTI" && Number(maxSelect) <= 1) setMaxSelect("5");
            }}
            options={MODE_OPTIONS}
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Min. Pilihan</span>
              <FormattedNumberInput
                allowDecimal={false}
                value={minSelect}
                onValueChange={setMinSelect}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Maks. Pilihan</span>
              <FormattedNumberInput
                allowDecimal={false}
                value={maxSelect}
                onValueChange={(val) => setMaxSelect(mode === "SINGLE" && Number(val) > 1 ? "1" : val)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </label>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 px-3 py-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={isRequired}
              onChange={(e) => {
                setIsRequired(e.target.checked);
                if (e.target.checked && Number(minSelect) < 1) setMinSelect("1");
              }}
              className="accent-[var(--primary)]"
            />
            Wajib dipilih pelanggan sebelum tambah ke keranjang
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={() => { setGroupModalOpen(false); setEditingGroup(null); }}>Batal</ActionButton>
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
        description="Opsi modifier akan dinonaktifkan secara aman bila tidak dipakai pesanan aktif."
        confirmLabel="Hapus"
        danger
        loading={delModMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && delModMut.mutate(deleteTarget.id)}
      />
    </SplitSidebarLayout>
  );
}
