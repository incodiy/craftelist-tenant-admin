"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  createModifierGroup,
  deleteModifier,
  listModifierGroups,
  listModifiers,
  type ModifierDto,
  type SelectionMode,
} from "@/lib/f3-api";

type ModifierRow = ModifierDto & Record<string, unknown>;

const MODE_OPTIONS = [
  { value: "SINGLE", label: "Pilih Satu" },
  { value: "MULTI", label: "Pilih Banyak" },
];

const TRIGGER_LABELS: Record<string, string> = {
  ON_PRODUCTION: "Saat Produksi",
  ON_SALE_FULFILLMENT: "Saat Penjualan",
};

export function ModifiersTab({ auth }: { auth: TenantAuthOptions }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [gName, setGName] = useState("");
  const [mode, setMode] = useState<SelectionMode>("MULTI");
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          Grup modifier ringan dapat ditambah cepat di bawah; opsi modifier dikelola di halaman terstruktur.
        </p>
        <Link
          href="/catalog/modifiers/create"
          className="inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] transition hover:bg-[var(--primary-hover)]"
        >
          + Tambah Opsi Modifier
        </Link>
      </div>

      <SurfaceCard className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)]">Tambah Cepat Grup Modifier</h2>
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

      <CraftTable<ModifierRow>
        tableId="tenant-modifiers-table"
        tier="enterprise"
        language="id"
        data={modifiers as ModifierRow[]}
        isLoading={modsQuery.isLoading}
        searchPlaceholder="Cari nama modifier..."
        emptyMessage="Belum ada modifier. Buat grup modifier lalu klik + Tambah Opsi Modifier."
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
            onEdit={() => router.push(`/catalog/modifiers/${row.id}/edit`)}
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
