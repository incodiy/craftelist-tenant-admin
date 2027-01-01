"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ActionButton,
  CraftSlidingTabs,
  DetailDrawer,
  ErrorState,
  MoneyText,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { createPlanFromRecipe } from "@/lib/product-studio-api";
import type { RecipeDto } from "@/lib/recipes-api";
import { RecipeHistoryTab } from "./RecipeHistoryTab";
import { estimateIngredientLineCost, humanizeGroupLabel, isZeroDecimalString } from "./recipe-utils";

interface RecipeDetailDrawerProps {
  recipe: RecipeDto | null;
  auth: TenantAuthOptions;
  isOwner: boolean;
  canManage: boolean;
  canViewCosts: boolean;
  onClose: () => void;
  onActivated?: (newRecipeId: string) => void;
}

export function RecipeDetailDrawer({
  recipe,
  auth,
  isOwner,
  canManage,
  canViewCosts,
  onClose,
  onActivated,
}: RecipeDetailDrawerProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"bom" | "history">("bom");
  const [studioErr, setStudioErr] = useState<string | null>(null);

  const cloneToStudioMut = useMutation({
    mutationFn: (rid: string) => createPlanFromRecipe(auth, rid),
    onSuccess: (res) => {
      onClose();
      router.push(`/catalog/plans/${res.data.id}`);
    },
    onError: (err) => {
      setStudioErr(err instanceof Error ? err.message : "Gagal membuka resep di Product Studio.");
    },
  });

  return (
    <DetailDrawer
      open={Boolean(recipe)}
      onClose={() => {
        setTab("bom");
        setStudioErr(null);
        onClose();
      }}
      maxWidthClass="max-w-2xl"
      title={recipe ? `${recipe.name} (v${recipe.version})` : "Detail Resep"}
      subtitle={
        recipe
          ? `${recipe.output_item_sku} — ${recipe.output_item_name} (${recipe.output_unit_code})`
          : undefined
      }
    >
      {recipe ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge
              label={recipe.is_active ? "Aktif" : "Arsip Versi"}
              tone={recipe.is_active ? "success" : "neutral"}
              dot={recipe.is_active}
            />
            <StatusBadge
              label={recipe.output_item_type === "SUB_RECIPE" ? "Sub-Resep" : "Produk Jadi"}
              tone={recipe.output_item_type === "SUB_RECIPE" ? "warning" : "info"}
            />
            {recipe.has_zero_qty ? (
              <StatusBadge label="Ada takaran 0" tone="warning" dot />
            ) : null}
            {recipe.production_batch_count > 0 ? (
              <StatusBadge label={`${recipe.production_batch_count} batch historis`} tone="info" />
            ) : null}
            {recipe.parent_recipe_count > 0 ? (
              <StatusBadge label={`Dipakai ${recipe.parent_recipe_count} resep induk`} tone="warning" />
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <Link
                href={`/recipes/${recipe.id}/edit`}
                className="inline-flex min-h-9 items-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]/50"
              >
                Edit / Revisi Resep
              </Link>
            ) : null}
            {canViewCosts ? (
              <Link
                href={`/hpp-simulator?recipeId=${recipe.id}`}
                className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-95"
              >
                Kalkulator HPP
              </Link>
            ) : null}
            {isOwner ? (
              <ActionButton
                type="button"
                variant="secondary"
                disabled={cloneToStudioMut.isPending}
                onClick={() => {
                  setStudioErr(null);
                  cloneToStudioMut.mutate(recipe.id);
                }}
                className="min-h-9 px-3 text-xs"
              >
                {cloneToStudioMut.isPending ? "Membuka..." : "Buka di Product Studio"}
              </ActionButton>
            ) : null}
          </div>

          {studioErr ? (
            <ErrorState message={studioErr} onRetry={() => cloneToStudioMut.mutate(recipe.id)} />
          ) : null}

          <CraftSlidingTabs
            tabs={[
              { id: "bom", label: `Komposisi BOM (${recipe.ingredients.length})` },
              { id: "history", label: "Versi & Riwayat" },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as "bom" | "history")}
          />

          {tab === "bom" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Skala Resep</p>
                  <p className="font-mono font-bold tabular-nums">{recipe.base_recipe_multiplier}x</p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Hasil / Batch</p>
                  <p className="font-mono font-bold tabular-nums">
                    {recipe.expected_yield_qty} {recipe.output_unit_code}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Susut Panggang</p>
                  <p className="font-mono font-bold tabular-nums">{recipe.bake_loss_pct}%</p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Durasi Batch</p>
                  <p className="font-mono font-bold tabular-nums">±{recipe.estimated_prep_minutes} mnt</p>
                </div>
              </div>

              {canViewCosts ? (
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)]/80 bg-[var(--surface)] p-3 text-[11px] sm:grid-cols-4">
                  <div>
                    <span className="text-[var(--text-muted)]">Tenaga: </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {recipe.labor_low_pct}–{recipe.labor_high_pct}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Ops: </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {recipe.ops_low_pct}–{recipe.ops_high_pct}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Risiko: </span>
                    <span className="font-mono font-semibold tabular-nums">{recipe.risk_pct}%</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Target Profit: </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {recipe.profit_low_pct}–{recipe.profit_high_pct}%
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                {recipe.ingredients.map((ing) => {
                  const estLine = estimateIngredientLineCost(
                    ing.qty_per_base_recipe,
                    recipe.base_recipe_multiplier,
                    ing.scales_with_yield,
                    ing.reference_unit_cost,
                  );
                  const isZero = isZeroDecimalString(ing.qty_per_base_recipe);
                  return (
                    <div
                      key={ing.inventory_item_id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                        isZero
                          ? "border-[var(--warning)]/40 bg-[var(--warning-bg)]/20"
                          : "border-[var(--border)] bg-[var(--surface)]"
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[var(--primary)]">
                            {ing.sku_code}
                          </span>
                          <span className="font-semibold text-[var(--text)]">{ing.item_name}</span>
                          {ing.is_packaging ? <StatusBadge label="Kemasan" tone="neutral" /> : null}
                          {ing.item_type === "SUB_RECIPE" ? (
                            <StatusBadge label="Sub-Resep" tone="warning" dot />
                          ) : null}
                          {ing.substitution_group_name || ing.substitution_group ? (
                            <StatusBadge
                              label={ing.substitution_group_name || humanizeGroupLabel(ing.substitution_group ?? "")}
                              tone="info"
                            />
                          ) : null}
                          {isZero ? <StatusBadge label="Takaran 0" tone="warning" /> : null}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {ing.scales_with_yield ? "Ikut skala resep" : "Tetap per batch"}
                          {canViewCosts && ing.cost_visible && ing.reference_unit_cost !== null ? (
                            <> · Patokan Rp {ing.reference_unit_cost}/{ing.unit_code}</>
                          ) : null}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold tabular-nums text-[var(--text)]">
                          {ing.qty_per_base_recipe} {ing.unit_code}
                        </p>
                        {canViewCosts && ing.cost_visible ? (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            <MoneyText value={estLine} />
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <RecipeHistoryTab
              auth={auth}
              recipeId={recipe.id}
              canManage={canManage}
              onActivated={(newId) => {
                onActivated?.(newId);
                onClose();
              }}
            />
          )}
        </div>
      ) : null}
    </DetailDrawer>
  );
}
