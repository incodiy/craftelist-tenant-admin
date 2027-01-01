"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  Maximize2,
  Minimize2,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { ProductSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { TenantScopeBadge } from "@/components/TenantScopeBadge";
import { useCatalogPermissions } from "@/hooks/useCatalogPermissions";
import { listPosCategories } from "@/lib/pos-api";
import {
  deleteRecipe,
  getRecipesSummary,
  listRecipesPage,
  toggleRecipeActive,
  type RecipeDto,
} from "@/lib/recipes-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { RecipeCloneModal } from "./RecipeCloneModal";
import { RecipeDetailDrawer } from "./RecipeDetailDrawer";

type RecipeRow = RecipeDto & Record<string, unknown>;
type FilterChip = "all" | "fg" | "sub" | "pkg" | "loss" | "erosion";

export function RecipesManager() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const perms = useCatalogPermissions(auth);
  const isOwner = Boolean(activeRole && activeRole.toUpperCase() === "OWNER");

  const [chip, setChip] = useState<FilterChip>("all");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pageSize, setPageSize] = useState(15);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [detailTarget, setDetailTarget] = useState<RecipeDto | null>(null);
  const [cloneSource, setCloneSource] = useState<RecipeDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecipeDto | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [tableError, setTableError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      setRefreshTick((t) => t + 1);
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes", "summary"] });
    }, 30_000);
    return () => window.clearInterval(id);
  }, [autoRefresh, qc]);

  const summaryQuery = useQuery({
    queryKey: ["tenant", "recipes", "summary", activeTenantId],
    queryFn: () => getRecipesSummary(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });
  const catsQuery = useQuery({
    queryKey: ["tenant", "masters", "categories", activeTenantId],
    queryFn: () => listPosCategories(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const invalidateAll = () => {
    setRefreshTick((t) => t + 1);
    void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
  };

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteRecipe(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Resep berhasil dihapus." });
      invalidateAll();
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus resep." });
    },
  });

  const toggleMut = useMutation({
    mutationFn: (vars: { id: string; next: boolean }) => toggleRecipeActive(auth, vars.id, vars.next),
    onSuccess: (res) => {
      setFeedback({
        kind: "success",
        text: `Resep ${res.data.name} (v${res.data.version}) kini ${res.data.is_active ? "aktif" : "diarsipkan"}.`,
      });
      invalidateAll();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mengubah status resep." }),
  });

  const fetcher = useCallback(
    async (params: { page: number; pageSize: number }) => {
      setTableError(null);
      try {
        const res = await listRecipesPage(auth, {
          page: params.page,
          perPage: params.pageSize,
          search: debouncedSearch || undefined,
          outputItemType: chip === "fg" ? "FINISHED_GOOD" : chip === "sub" ? "SUB_RECIPE" : "",
          hasPackaging: chip === "pkg" ? true : undefined,
          hasBakeLoss: chip === "loss" ? true : undefined,
          hasMarginErosion: chip === "erosion" ? true : undefined,
          includeInactive,
        });
        const total = res.meta?.total ?? res.data.length;
        return {
          data: res.data as RecipeRow[],
          total,
          totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
        };
      } catch (err) {
        setTableError(err instanceof Error ? err.message : "Gagal memuat daftar resep.");
        throw err;
      }
    },
    [auth, debouncedSearch, chip, includeInactive],
  );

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

  const summary = summaryQuery.data?.data;
  const queryScopeKey = `${activeTenantId}:${chip}:${includeInactive}:${debouncedSearch}:${pageSize}:${refreshTick}`;
  const chipBtn = (id: FilterChip, label: string, count?: number | null) => (
    <button
      key={id}
      type="button"
      onClick={() => setChip(id)}
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition ${
        chip === id
          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]/50"
      }`}
    >
      <span>{label}</span>
      {typeof count === "number" ? <span className="font-mono text-[10px] opacity-80">{count}</span> : null}
    </button>
  );

  const shellCls = isFullscreen
    ? "fixed inset-0 z-40 overflow-y-auto bg-[var(--bg)] p-4 sm:p-6"
    : "";

  return (
    <div className={shellCls}>
      <div className="space-y-5">
        <PageHeader
          title="Resep & BOM"
          subtitle="Komposisi produk, sub-resep 1 level, susut panggang, riwayat versi immutable & rollback."
          scopeBadge={<TenantScopeBadge />}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`inline-flex min-h-9 items-center rounded-xl border px-3 text-xs font-semibold ${
                  autoRefresh
                    ? "border-[var(--success)]/50 bg-[var(--success-bg)]/40 text-[var(--success-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                }`}
              >
                {autoRefresh ? "Auto 30s: Aktif" : "Auto 30s"}
              </button>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => setIsFullscreen((v) => !v)}
                className="min-h-9 gap-1.5 px-3 text-xs"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
                {isFullscreen ? "Keluar (Esc)" : "Layar Penuh"}
              </ActionButton>
              {perms.canManageCatalog ? (
                <Link
                  href="/recipes/create"
                  className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] shadow-sm hover:bg-[var(--primary-hover)]"
                >
                  + Buat Resep
                </Link>
              ) : null}
            </div>
          }
        />
        {!isFullscreen ? <ProductSubNav /> : null}

        <SplitSidebarLayout
          sidebar={
            <>
              <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-1">
                <button type="button" onClick={() => { setChip("all"); setIncludeInactive(false); }} className="text-left">
                  <StatCard label="Resep Aktif" value={summary?.total_active ?? 0} tone="neutral" loading={summaryQuery.isLoading} />
                </button>
                <button type="button" onClick={() => setChip("sub")} className="text-left">
                  <StatCard label="Memakai Sub-Resep" value={summary?.with_sub_recipe ?? 0} tone="warning" loading={summaryQuery.isLoading} />
                </button>
                <button type="button" onClick={() => setChip("loss")} className="text-left">
                  <StatCard label="Ada Susut Panggang" value={summary?.with_bake_loss ?? 0} tone="info" loading={summaryQuery.isLoading} />
                </button>
                {summary?.cost_visible ? (
                  <button type="button" onClick={() => setChip("erosion")} className="text-left">
                    <StatCard label="Erosi Margin" value={summary.margin_erosion_count ?? 0} tone={(summary.margin_erosion_count ?? 0) > 0 ? "danger" : "success"} loading={summaryQuery.isLoading} />
                  </button>
                ) : null}
                <button type="button" onClick={() => setIncludeInactive(true)} className="text-left">
                  <StatCard label="Arsip Versi" value={summary?.total_inactive ?? 0} tone="neutral" loading={summaryQuery.isLoading} />
                </button>
              </div>
              <ContextualGuideBanner
                compact
                storageKey="recipes-manager"
                defaultOpen
                title="Panduan Resep & BOM"
                summary="Setiap item output hanya memiliki 1 resep aktif. Gunakan Riwayat & Versi di laci detail untuk rollback."
                items={[
                  { term: "Histori Aman", description: "Resep yang sudah dipakai batch produksi tidak bisa dihapus dan otomatis membuat versi baru saat diedit." },
                  { term: "RBAC Biaya", description: "Nominal biaya & Kalkulator HPP mengikuti izin dinamis di Pengaturan Staf & RBAC." },
                ]}
              />
            </>
          }
        >
          <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          {summaryQuery.isError ? <ErrorState message={summaryQuery.error.message} onRetry={() => void summaryQuery.refetch()} /> : null}
          {tableError ? <ErrorState message={tableError} onRetry={invalidateAll} /> : null}

          <SurfaceCard className="space-y-3 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {chipBtn("all", "Semua", summary?.total_active)}
                {chipBtn("fg", "Produk Jadi")}
                {chipBtn("sub", "Sub-Resep", summary?.with_sub_recipe)}
                {chipBtn("pkg", "Ada Kemasan", summary?.with_packaging)}
                {chipBtn("loss", "Ada Susut", summary?.with_bake_loss)}
                {perms.canViewCosts ? chipBtn("erosion", "Erosi Margin", summary?.margin_erosion_count) : null}
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={includeInactive}
                  onChange={(e) => setIncludeInactive(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Tampilkan Arsip Versi
              </label>
            </div>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama resep, SKU, atau item output..."
              className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
            />
          </SurfaceCard>

          <CraftTable<RecipeRow>
            key={queryScopeKey}
            tableId="tenant-recipes-table"
            tier="enterprise"
            language="id"
            fetcher={fetcher}
            pageSize={pageSize}
            pageSizeOptions={[10, 15, 25, 50]}
            onPageSizeChange={setPageSize}
            emptyMessage="Tidak ada resep yang cocok dengan filter ini."
            enableExport
            exportFilename="craftelist-recipes"
            enableColumnToggle
            onRefresh={invalidateAll}
            onRowClick={(row) => setDetailTarget(row)}
            onDuplicateRow={
              perms.canManageCatalog
                ? (src) => setCloneSource(src)
                : undefined
            }
            columns={[
              {
                key: "name",
                label_id: "Resep & Output",
                label_en: "Recipe & Output",
                render: (_v, row) => (
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[var(--text)]">{row.name}</span>
                      <StatusBadge label={`v${row.version}`} tone="neutral" />
                      <StatusBadge label={row.is_active ? "Aktif" : "Arsip"} tone={row.is_active ? "success" : "neutral"} dot={row.is_active} />
                      {row.has_zero_qty ? <StatusBadge label="Takaran 0" tone="warning" /> : null}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      <span className="font-mono font-semibold text-[var(--primary)]">{row.output_item_sku}</span> — {row.output_item_name} · {row.ingredients.length} bahan
                    </p>
                  </div>
                ),
              },
              {
                key: "base_recipe_multiplier",
                label_id: "Skala / Yield / Susut",
                label_en: "Scale / Yield",
                render: (_v, row) => (
                  <div className="text-[11px]">
                    <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                      {row.base_recipe_multiplier}x → {row.expected_yield_qty} {row.output_unit_code}
                    </span>
                    <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                      Susut {row.bake_loss_pct}% · ±{row.estimated_prep_minutes} mnt
                    </p>
                  </div>
                ),
              },
              {
                key: "ingredients",
                label_id: "Komposisi",
                label_en: "Components",
                render: (_v, row) => (
                  <div className="flex flex-wrap gap-1">
                    {row.output_item_type === "SUB_RECIPE" ? <StatusBadge label="Sub-Resep" tone="warning" dot /> : null}
                    {row.ingredients.some((i) => i.item_type === "SUB_RECIPE") ? <StatusBadge label="+Sub" tone="warning" /> : null}
                    {row.ingredients.some((i) => i.is_packaging) ? <StatusBadge label="Kemasan" tone="neutral" /> : null}
                    {row.production_batch_count > 0 ? <StatusBadge label={`${row.production_batch_count} batch`} tone="info" /> : null}
                  </div>
                ),
              },
            ]}
            actions={(row) => (
              <RowActions
                onEdit={perms.canManageCatalog ? () => router.push(`/recipes/${row.id}/edit`) : undefined}
                editLabel="Edit resep"
                onDelete={perms.canManageCatalog ? () => setDeleteTarget(row) : undefined}
                deleteLabel="Hapus resep"
                deleteDisabled={deleteMut.isPending}
                primaryAction={
                  perms.canViewCosts ? (
                    <Link
                      href={`/hpp-simulator?recipeId=${row.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex h-8 items-center rounded-lg bg-[var(--primary)] px-2.5 text-[11px] font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
                    >
                      HPP
                    </Link>
                  ) : (
                    <ActionButton
                      type="button"
                      variant="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailTarget(row);
                      }}
                      className="h-8 px-2.5 text-[11px]"
                    >
                      Detail
                    </ActionButton>
                  )
                }
                overflowItems={
                  perms.canManageCatalog && !row.is_active
                    ? [
                        {
                          id: "activate-version",
                          label: "Aktifkan Versi Ini",
                          onSelect: () => toggleMut.mutate({ id: row.id, next: true }),
                        },
                      ]
                    : undefined
                }
              />
            )}
          />
        </SplitSidebarLayout>

        <RecipeDetailDrawer
          recipe={detailTarget}
          auth={auth}
          isOwner={isOwner}
          canManage={perms.canManageCatalog}
          canViewCosts={perms.canViewCosts}
          onClose={() => setDetailTarget(null)}
          onActivated={invalidateAll}
        />

        <RecipeCloneModal
          source={cloneSource}
          auth={auth}
          categories={catsQuery.data?.data ?? []}
          onClose={() => setCloneSource(null)}
          onCloned={() => {
            setCloneSource(null);
            setFeedback({ kind: "success", text: "Resep berhasil diduplikasi sebagai versi baru." });
            invalidateAll();
          }}
          onError={(msg) => setFeedback({ kind: "error", text: msg })}
        />

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title={`Hapus Resep "${deleteTarget?.name ?? ""}"?`}
          description="Resep akan dinonaktifkan secara aman (soft-delete). Server otomatis menolak bila masih dipakai batch produksi, Product Studio, atau resep induk aktif."
          confirmLabel="Hapus"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        />
      </div>
    </div>
  );
}
