"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  DetailDrawer,
  EmptyState,
  ErrorState,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import {
  cloneRecipe,
  deleteRecipe,
  listInventoryItems,
  listRecipes,
  type RecipeDto,
} from "@/lib/f3-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type RecipeRow = RecipeDto & Record<string, unknown>;

interface FeedbackState {
  kind: "success" | "error";
  text: string;
}

export function RecipesManager() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [cloneSourceId, setCloneSourceId] = useState<string | null>(null);
  const [cloneName, setCloneName] = useState("");
  const [cloneTarget, setCloneTarget] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<RecipeDto | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const recipesQuery = useQuery({
    queryKey: ["tenant", "recipes", activeTenantId],
    queryFn: () => listRecipes(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const itemsQuery = useQuery({
    queryKey: ["tenant", "inventory-items", activeTenantId, "all"],
    queryFn: () => listInventoryItems(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const cloneMut = useMutation({
    mutationFn: () =>
      cloneRecipe(auth, cloneSourceId ?? "", {
        new_name: cloneName.trim(),
        target_output_inventory_item_id: cloneTarget || itemsQuery.data?.data[0]?.id || "",
      }),
    onSuccess: () => {
      setCloneSourceId(null);
      setCloneName("");
      setFeedback({ kind: "success", text: "Resep berhasil diduplikasi." });
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menduplikasi resep.",
      }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteRecipe(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Resep berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus resep.",
      });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola resep & BOM." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const allItems = itemsQuery.data?.data ?? [];
  const itemOptions = allItems.map((it) => ({
    value: it.id,
    label: `${it.sku_code} — ${it.name}`,
  }));
  const recipes = recipesQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text)]">Resep &amp; BOM</h1>
            <TenantScopeBadge />
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola komposisi resep, sub-resep 1 level, parameter overhead HPP, dan duplikasi varian secara aman.
          </p>
        </div>
        <Link
          href="/recipes/create"
          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)] shadow-sm transition hover:bg-[var(--primary-hover)]"
        >
          + Buat Resep
        </Link>
      </div>

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Total Resep Aktif" value={recipes.length} tone="neutral" loading={recipesQuery.isLoading} />
              <StatCard
                label="Resep dengan Sub-Resep"
                value={recipes.filter((r) => r.ingredients.some((i) => i.item_type === "SUB_RECIPE")).length}
                tone="warning"
                loading={recipesQuery.isLoading}
              />
              <StatCard label="Bahan Tersedia" value={allItems.length} tone="info" loading={itemsQuery.isLoading} />
            </div>

            <ContextualGuideBanner
              compact
              storageKey="recipes-manager"
              defaultOpen
              title="Panduan Resep & BOM"
              summary="Setiap resep menghitung komposisi bahan baku, sub-resep 1 level, overhead, dan estimasi durasi batch untuk penjadwalan Pre-Order."
              items={[
                { term: "Duplikasi Resep", description: "Gunakan aksi duplikasi di tabel untuk menyalin komposisi ke varian item lain." },
                { term: "Simulasi HPP", description: "Klik Simulasi HPP pada baris resep untuk menguji margin jual langsung." },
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

      {recipesQuery.isError ? <ErrorState message={recipesQuery.error.message} onRetry={() => void recipesQuery.refetch()} /> : null}
      {itemsQuery.isError ? <ErrorState message={itemsQuery.error.message} onRetry={() => void itemsQuery.refetch()} /> : null}

      <CraftTable<RecipeRow>
        tableId="tenant-recipes-table"
        tier="enterprise"
        language="id"
        data={recipes as RecipeRow[]}
        isLoading={recipesQuery.isLoading}
        searchPlaceholder="Cari nama resep..."
        emptyMessage="Belum ada resep. Klik + Buat Resep untuk menambahkan resep baru."
        enableExport
        exportFilename="craftelist-recipes"
        enableColumnToggle
        onRefresh={() => void recipesQuery.refetch()}
        onDuplicateRow={(sourceRow) => {
          setCloneSourceId(sourceRow.id);
          setCloneName(`${sourceRow.name} (Salinan)`);
          setCloneTarget(sourceRow.output_inventory_item_id);
        }}
        columns={[
          {
            key: "name",
            label_id: "Nama Resep",
            label_en: "Recipe Name",
            sortable: true,
            render: (_v, row) => (
              <div>
                <p className="text-xs font-bold text-[var(--text)]">{row.name}</p>
                <p className="text-[11px] text-[var(--text-muted)]">Versi {row.version} · {row.ingredients.length} komponen bahan</p>
              </div>
            ),
          },
          {
            key: "base_recipe_multiplier",
            label_id: "Skala / Hasil / Durasi",
            label_en: "Scale / Yield",
            render: (_v, row) => (
              <div>
                <span className="font-mono text-xs tabular-nums">
                  {row.base_recipe_multiplier}x → {row.expected_yield_qty}
                </span>
                {(row.estimated_prep_minutes ?? 0) > 0 ? (
                  <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                    ±{row.estimated_prep_minutes} mnt / batch
                  </p>
                ) : null}
              </div>
            ),
          },
          {
            key: "ingredients",
            label_id: "Jenis Komponen",
            label_en: "Components",
            render: (_v, row) => (
              <div className="flex flex-wrap gap-1">
                {row.ingredients.some((i) => i.item_type === "SUB_RECIPE") ? (
                  <StatusBadge label="Sub-Resep" tone="warning" dot />
                ) : null}
                {row.ingredients.some((i) => i.is_packaging) ? (
                  <StatusBadge label="Kemasan" tone="neutral" />
                ) : (
                  <StatusBadge label="Bahan Baku" tone="info" />
                )}
              </div>
            ),
          },
        ]}
        actions={(row) => (
          <RowActions
            onEdit={() => router.push(`/recipes/${row.id}/edit`)}
            editLabel="Edit resep"
            onDelete={() => setDeleteTarget(row)}
            deleteLabel="Hapus resep"
            deleteDisabled={deleteMut.isPending}
            primaryAction={
              <Link
                href={`/hpp-simulator?recipeId=${row.id}`}
                className="inline-flex h-8 items-center rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
              >
                Simulasi HPP
              </Link>
            }
          />
        )}
      />

      </SplitSidebarLayout>

      <DetailDrawer
        open={Boolean(cloneSourceId)}
        onClose={() => setCloneSourceId(null)}
        variant="modal"
        maxWidthClass="max-w-md"
        title="Duplikasi Resep"
        subtitle="Salin komposisi bahan, sub-resep, overhead, dan estimasi waktu ke target item baru."
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            cloneMut.mutate();
          }}
          className="space-y-3"
        >
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
            <span>Nama Resep Baru *</span>
            <input
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              placeholder="Nama resep baru"
              required
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal"
            />
          </label>
          <CraftSelect
            id="clone-recipe-target"
            label="Target Item Output"
            value={cloneTarget || allItems[0]?.id || ""}
            onChange={setCloneTarget}
            options={itemOptions}
          />
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={() => setCloneSourceId(null)}>
              Batal
            </ActionButton>
            <ActionButton type="submit" disabled={cloneMut.isPending}>
              {cloneMut.isPending ? "Menyalin..." : "Duplikasi"}
            </ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Resep "${deleteTarget?.name ?? ""}"?`}
        description="Resep akan dinonaktifkan secara aman (soft-delete) tanpa menghapus histori batch produksi yang sudah tercatat."
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
