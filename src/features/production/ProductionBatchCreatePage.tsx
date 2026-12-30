"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActionButton,
  ArrowLeft,
  ContextualGuideBanner,
  CraftSelect,
  EmptyState,
  ErrorState,
  InfoTooltip,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import { listInventoryItems, listRecipes, type MasterRefItem } from "@/lib/f3-api";
import { createProductionBatch } from "@/lib/f4-api";
import { listOrders } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  ProductionBatchOptionalSections,
  type LinkedOrderDraft,
  type SubDraft,
} from "./ProductionBatchOptionalSections";
import {
  computeExpectedYieldPreview,
  formatCleanQty,
  getOrderStatusLabel,
  isValidPositiveDecimal,
} from "./production-utils";

export function ProductionBatchCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();

  const [outletId, setOutletId] = useState("");
  const [recipeId, setRecipeId] = useState("");
  const [multiplier, setMultiplier] = useState("1");
  const [notes, setNotes] = useState("");
  const [linkedRows, setLinkedRows] = useState<LinkedOrderDraft[]>([]);
  const [subRows, setSubRows] = useState<SubDraft[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = useMemo(
    () => (accessToken && activeTenantId ? { token: accessToken, tenantId: activeTenantId } : null),
    [accessToken, activeTenantId],
  );

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth?.tenantId],
    queryFn: () =>
      tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=100", { method: "GET" }, auth!),
    enabled: Boolean(auth),
  });
  const recipesQ = useQuery({
    queryKey: ["tenant", "recipes", auth?.tenantId],
    queryFn: () => listRecipes(auth!),
    enabled: Boolean(auth),
  });
  const itemsQ = useQuery({
    queryKey: ["tenant", "inventory-items", auth?.tenantId],
    queryFn: () => listInventoryItems(auth!),
    enabled: Boolean(auth),
  });
  const ordersQ = useQuery({
    queryKey: ["tenant", "orders", "po-linkable", auth?.tenantId, outletId],
    queryFn: () => listOrders(auth!, { outletId, orderType: "PRE_ORDER", perPage: 50 }),
    enabled: Boolean(auth && outletId),
  });

  const activeRecipes = useMemo(
    () => (recipesQ.data?.data ?? []).filter((r) => r.is_active),
    [recipesQ.data],
  );

  // Pre-fill outlet & matching active recipe when navigated from POS Out-of-Stock popover (P1-16).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const qOutlet = sp.get("outlet_id")?.trim();
    const qItem = sp.get("item_id")?.trim();
    if (qOutlet && !outletId && (outletsQ.data?.data ?? []).some((o) => o.id === qOutlet)) {
      setOutletId(qOutlet);
    }
    if (qItem && !recipeId && activeRecipes.length > 0) {
      const matched = activeRecipes.find((r) => r.output_inventory_item_id === qItem);
      if (matched) setRecipeId(matched.id);
    }
  }, [outletsQ.data, activeRecipes, outletId, recipeId]);
  const selectedRecipe = useMemo(
    () => activeRecipes.find((r) => r.id === recipeId) ?? null,
    [activeRecipes, recipeId],
  );

  const orderItemOptions = useMemo(() => {
    const linkable = (ordersQ.data?.data ?? []).filter((o) =>
      ["CONFIRMED", "IN_PRODUCTION", "AWAITING_VERIFICATION"].includes(o.status),
    );
    return linkable.flatMap((o) =>
      (o.items ?? []).map((oi) => ({
        orderId: o.id,
        orderItemId: oi.id,
        qty: String(oi.qty),
        label: `${o.order_no} · ${oi.name_snapshot} (${formatCleanQty(oi.qty, 2)}) · ${getOrderStatusLabel(o.status)}${o.pickup_date ? ` · ${formatIndoDateShort(o.pickup_date)}` : ""}`,
      })),
    );
  }, [ordersQ.data]);

  const rawItems = useMemo(
    () =>
      (itemsQ.data?.data ?? []).filter(
        (i) => i.item_type === "RAW_MATERIAL" || i.item_type === "PACKAGING",
      ),
    [itemsQ.data],
  );

  const subGroupOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const ing of selectedRecipe?.ingredients ?? []) {
      const key = ing.substitution_group?.trim() || ing.sku_code;
      if (!map.has(key)) map.set(key, `${ing.item_name} (${key})`);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [selectedRecipe]);

  const expectedYieldPreview = useMemo(() => {
    if (!selectedRecipe) return null;
    return computeExpectedYieldPreview(
      selectedRecipe.base_recipe_multiplier,
      selectedRecipe.expected_yield_qty,
      multiplier,
    );
  }, [selectedRecipe, multiplier]);

  const bomPreview = useMemo(() => {
    if (!selectedRecipe || !isValidPositiveDecimal(multiplier)) return [];
    const scale = Number(multiplier) / (Number(selectedRecipe.base_recipe_multiplier) || 1);
    return selectedRecipe.ingredients.map((ing) => {
      const qty = ing.scales_with_yield
        ? Number(ing.qty_per_base_recipe) * scale
        : Number(ing.qty_per_base_recipe);
      const subMatch = subRows.find(
        (s) =>
          s.group_or_sku === (ing.substitution_group?.trim() || ing.sku_code) &&
          s.replacement_item_id,
      );
      const repl = subMatch ? rawItems.find((i) => i.id === subMatch.replacement_item_id) : null;
      return {
        key: `${ing.inventory_item_id}-${ing.sku_code}`,
        name: repl ? `${repl.name} (pengganti)` : ing.item_name,
        qty,
      };
    });
  }, [selectedRecipe, multiplier, subRows, rawItems]);

  const createMut = useMutation({
    mutationFn: async () => {
      if (!auth) throw new Error("Sesi tidak aktif. Silakan masuk kembali.");
      if (!outletId) throw new Error("Pilih outlet tujuan produksi.");
      if (!recipeId) throw new Error("Pilih resep aktif yang akan diproduksi.");
      if (!isValidPositiveDecimal(multiplier)) {
        throw new Error("Multiplier harus angka positif (> 0, maks. 4 desimal).");
      }
      const substitution_map: Record<string, string> = {};
      for (const s of subRows) {
        if (!s.group_or_sku && !s.replacement_item_id) continue;
        if (!s.group_or_sku || !s.replacement_item_id) {
          throw new Error("Lengkapi grup/bahan asal dan bahan pengganti pada baris substitusi.");
        }
        substitution_map[s.group_or_sku] = s.replacement_item_id;
      }
      const linked_orders: { order_id: string; order_item_id: string; allocated_qty: string }[] = [];
      for (const lo of linkedRows) {
        if (!lo.order_item_id) continue;
        if (!isValidPositiveDecimal(lo.allocated_qty)) {
          throw new Error("Jumlah alokasi order tertaut harus lebih dari 0.");
        }
        linked_orders.push({
          order_id: lo.order_id,
          order_item_id: lo.order_item_id,
          allocated_qty: lo.allocated_qty.trim(),
        });
      }
      return createProductionBatch(auth, {
        outlet_id: outletId,
        recipe_id: recipeId,
        multiplier: multiplier.trim(),
        linked_orders: linked_orders.length > 0 ? linked_orders : undefined,
        substitution_map: Object.keys(substitution_map).length > 0 ? substitution_map : undefined,
        notes: notes.trim() || null,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "production-batches"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "material-shortages"] });
      router.push("/production?tab=batches");
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : "Gagal menjadwalkan batch produksi.");
    },
  });

  if (!auth) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] underline">
            masuk terlebih dahulu
          </Link>{" "}
          untuk menjadwalkan batch produksi.
        </p>
      </SurfaceCard>
    );
  }

  if (outletsQ.isLoading || recipesQ.isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-10 w-64" />
        <SkeletonBlock className="h-72 w-full" />
      </div>
    );
  }

  if (!outletsQ.isError && (outletsQ.data?.data ?? []).length === 0) {
    return (
      <EmptyState
        title="Belum Ada Outlet Terdaftar"
        description="Buat minimal satu outlet terlebih dahulu sebelum menjadwalkan batch produksi."
        actionLabel="Buka Daftar Outlet"
        onAction={() => router.push("/outlets")}
      />
    );
  }

  if (!recipesQ.isError && activeRecipes.length === 0) {
    return (
      <EmptyState
        title="Belum Ada Resep Aktif"
        description="Buat dan aktifkan minimal satu resep/BOM agar dapur dapat menjadwalkan batch produksi."
        actionLabel="Buka Resep & BOM"
        onAction={() => router.push("/recipes")}
      />
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMut.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-1">
        <Link
          href="/production?tab=batches"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Produksi &amp; Shortage
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">Jadwalkan Batch Produksi Baru</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Tentukan outlet, resep aktif, skala multiplier, substitusi bahan, dan tautan Pre-Order (opsional).
        </p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <SurfaceCard className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text)]">Informasi Utama Batch</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {outletsQ.isError ? (
                <ErrorState message={outletsQ.error.message} onRetry={() => void outletsQ.refetch()} />
              ) : (
                <CraftSelect
                  id="batch-outlet"
                  label="Outlet Tujuan"
                  value={outletId}
                  onChange={(val) => {
                    setOutletId(val);
                    setLinkedRows([]);
                  }}
                  placeholder="Pilih outlet tujuan..."
                  searchable
                  options={(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
                />
              )}
              {recipesQ.isError ? (
                <ErrorState message={recipesQ.error.message} onRetry={() => void recipesQ.refetch()} />
              ) : (
                <CraftSelect
                  id="batch-recipe"
                  label="Resep Aktif"
                  value={recipeId}
                  onChange={(val) => {
                    setRecipeId(val);
                    setSubRows([]);
                  }}
                  placeholder="Pilih resep aktif..."
                  searchable
                  options={activeRecipes.map((r) => ({ value: r.id, label: `${r.name} (v${r.version})` }))}
                />
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <label htmlFor="batch-multiplier" className="text-xs font-semibold text-[var(--text)]">
                    Skala Multiplier (×) <span className="text-[var(--danger-fg)]">*</span>
                  </label>
                  <InfoTooltip
                    title="Skala Multiplier Resep"
                    content="Mengalikan seluruh bahan resep yang bertanda mengikuti skala. Misalnya 1× menghasilkan 5 pcs, maka 2× menghasilkan 10 pcs."
                  />
                </div>
                <input
                  id="batch-multiplier"
                  type="text"
                  inputMode="decimal"
                  value={multiplier}
                  onChange={(e) => setMultiplier(e.target.value)}
                  placeholder="Contoh: 1 atau 2.5"
                  required
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="batch-notes" className="block text-xs font-semibold text-[var(--text)]">
                  Catatan Rencana (opsional)
                </label>
                <input
                  id="batch-notes"
                  type="text"
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mis. Batch pagi shift 1 untuk etalase & PO"
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
                />
              </div>
            </div>
          </SurfaceCard>

          <ProductionBatchOptionalSections
            hasRecipe={Boolean(selectedRecipe)}
            hasOutlet={Boolean(outletId)}
            subGroupOptions={subGroupOptions}
            rawItemOptions={rawItems.map((i) => ({ value: i.id, label: `${i.name} (${i.sku_code})` }))}
            subRows={subRows}
            onSubRowsChange={setSubRows}
            itemsError={itemsQ.isError ? itemsQ.error.message : null}
            onRetryItems={() => void itemsQ.refetch()}
            orderItemOptions={orderItemOptions}
            ordersLoading={ordersQ.isLoading}
            ordersError={ordersQ.isError ? ordersQ.error.message : null}
            onRetryOrders={() => void ordersQ.refetch()}
            linkedRows={linkedRows}
            onLinkedRowsChange={setLinkedRows}
          />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <SurfaceCard className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Batch</h2>
              <StatusBadge label="Terjadwal" tone="neutral" dot />
            </div>
            <div className="space-y-2 border-y border-[var(--border)] py-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">Resep</span>
                <span className="truncate font-semibold text-[var(--text)]">{selectedRecipe?.name ?? "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">Multiplier</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                  {isValidPositiveDecimal(multiplier) ? `${formatCleanQty(multiplier, 4)}×` : "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">Estimasi Hasil</span>
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--primary)]">
                  {expectedYieldPreview !== null ? formatCleanQty(expectedYieldPreview, 2) : "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-muted)]">PO Tertaut</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                  {linkedRows.filter((l) => Boolean(l.order_item_id)).length} item
                </span>
              </div>
            </div>

            {bomPreview.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Perkiraan Kebutuhan Bahan ({bomPreview.length})
                </p>
                <div className="max-h-52 space-y-1 overflow-y-auto pr-1 text-[11px]">
                  {bomPreview.map((b) => (
                    <div
                      key={b.key}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-elevated)]/60 px-2.5 py-1.5"
                    >
                      <span className="truncate text-[var(--text)]">{b.name}</span>
                      <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--text)]">
                        {formatCleanQty(b.qty, 2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {formError ? (
              <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
                {formError}
              </div>
            ) : null}

            <div className="flex flex-col gap-2 pt-1">
              <ActionButton type="submit" variant="primary" loading={createMut.isPending} className="min-h-10 w-full">
                Jadwalkan Batch Produksi
              </ActionButton>
              <Link
                href="/production?tab=batches"
                className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
              >
                Batal
              </Link>
            </div>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="production-create"
            title="Alur Batch Produksi"
            summary="Stok bahan belum terpotong saat batch dijadwalkan. Cek kecukupan stok FEFO terlebih dahulu sebelum memulai dan menyelesaikan batch."
            compact
            defaultOpen={false}
          />
        </aside>
      </div>
    </form>
  );
}
