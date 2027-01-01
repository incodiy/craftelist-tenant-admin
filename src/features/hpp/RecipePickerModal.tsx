"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  Search,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listRecipesPage, type RecipeDto } from "@/lib/recipes-api";

const OUTPUT_FILTER_OPTIONS = [
  { value: "", label: "Semua Jenis Output" },
  { value: "FINISHED_GOOD", label: "Produk Jadi" },
  { value: "SUB_RECIPE", label: "Sub-Resep" },
];

interface RecipePickerModalProps {
  open: boolean;
  auth: TenantAuthOptions;
  selectedRecipeId?: string;
  initialErodedOnly?: boolean;
  onClose: () => void;
  onSelect: (recipe: RecipeDto) => void;
}

/**
 * Scalable server-side recipe picker modal (search + type + archived + margin erosion + pagination),
 * eliminating the 100-recipe `<CraftSelect>` ceiling on `/hpp-simulator`.
 */
export function RecipePickerModal({
  open,
  auth,
  selectedRecipeId,
  initialErodedOnly = false,
  onClose,
  onSelect,
}: RecipePickerModalProps) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [outputType, setOutputType] = useState<"" | "FINISHED_GOOD" | "SUB_RECIPE">("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [erodedOnly, setErodedOnly] = useState(initialErodedOnly);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (open) setErodedOnly(initialErodedOnly);
  }, [open, initialErodedOnly]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const query = useQuery({
    queryKey: [
      "tenant",
      "recipes",
      "picker",
      auth.tenantId,
      debouncedSearch,
      outputType,
      includeInactive,
      erodedOnly,
      page,
    ],
    queryFn: () =>
      listRecipesPage(auth, {
        page,
        perPage: 12,
        search: debouncedSearch,
        outputItemType: outputType,
        includeInactive,
        hasMarginErosion: erodedOnly || undefined,
      }),
    enabled: Boolean(open && auth.token && auth.tenantId),
    placeholderData: (prev) => prev,
  });

  const rows = (query.data?.data ?? []) as unknown as Array<Record<string, unknown>>;
  const meta = query.data?.meta;
  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / Math.max(1, meta.per_page))) : 1;

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title="Pilih Resep / SKU untuk Simulasi"
      subtitle="Cari ratusan resep aktif maupun arsip versi langsung dari database."
    >
      <div className="space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama resep atau kode SKU..."
              aria-label="Cari resep atau SKU"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] pr-3 pl-9 text-sm text-[var(--text)]"
            />
          </div>
          <CraftSelect
            id="picker-output-type"
            value={outputType}
            onChange={(v) => {
              setOutputType(v as "" | "FINISHED_GOOD" | "SUB_RECIPE");
              setPage(1);
            }}
            options={OUTPUT_FILTER_OPTIONS}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex cursor-pointer items-center gap-1.5 text-[var(--text)]">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => {
                setIncludeInactive(e.target.checked);
                setPage(1);
              }}
              className="accent-[var(--primary)]"
            />
            <span>Tampilkan arsip versi</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-[var(--text)]">
            <input
              type="checkbox"
              checked={erodedOnly}
              onChange={(e) => {
                setErodedOnly(e.target.checked);
                setPage(1);
              }}
              className="accent-[var(--danger)]"
            />
            <span>Hanya Margin Tergerus</span>
          </label>
          {query.isFetching ? (
            <StatusBadge label="Memuat..." tone="warning" dot />
          ) : null}
        </div>

        {query.isLoading ? <SkeletonBlock className="h-56 w-full rounded-xl" /> : null}
        {query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
        ) : null}

        {!query.isLoading && !query.isError ? (
          <>
            <CraftTable<Record<string, unknown>>
              tableId="hpp-recipe-picker"
              tier="basic"
              language="id"
              data={rows}
              emptyMessage="Tidak ada resep yang cocok dengan filter pencarian."
              columns={[
                {
                  key: "output_item_sku",
                  label_id: "SKU",
                  label_en: "SKU",
                  render: (v) => (
                    <span className="font-mono text-xs font-bold text-[var(--primary)]">
                      {String(v ?? "")}
                    </span>
                  ),
                },
                {
                  key: "name",
                  label_id: "Resep & Versi",
                  label_en: "Recipe",
                  render: (v, row) => (
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[var(--text)]">
                        {String(v ?? "")}{" "}
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          v{String(row.version ?? "1")}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge
                          label={row.is_active ? "Aktif" : "Arsip"}
                          tone={row.is_active ? "success" : "neutral"}
                          dot={Boolean(row.is_active)}
                        />
                        <StatusBadge
                          label={row.output_item_type === "SUB_RECIPE" ? "Sub-Resep" : "Produk Jadi"}
                          tone={row.output_item_type === "SUB_RECIPE" ? "warning" : "info"}
                        />
                      </div>
                    </div>
                  ),
                },
                {
                  key: "expected_yield_qty",
                  label_id: "Yield",
                  label_en: "Yield",
                  align: "right",
                  render: (v, row) => (
                    <span className="font-mono text-xs tabular-nums">
                      {String(v ?? "0")} {String(row.output_unit_code ?? "")}
                    </span>
                  ),
                },
                {
                  key: "id",
                  label_id: "Pilih",
                  label_en: "Select",
                  align: "right",
                  render: (v, row) => {
                    const isSelected = String(v) === selectedRecipeId;
                    return (
                      <ActionButton
                        type="button"
                        variant={isSelected ? "secondary" : "primary"}
                        onClick={() => {
                          onSelect(row as unknown as RecipeDto);
                          onClose();
                        }}
                        className="h-8 px-3 text-[11px]"
                      >
                        {isSelected ? "Dipilih" : "Pilih"}
                      </ActionButton>
                    );
                  },
                },
              ]}
            />

            {totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2 text-xs text-[var(--text-muted)]">
                <span>
                  Halaman {page} dari {totalPages} ({meta?.total ?? rows.length} resep)
                </span>
                <div className="flex gap-1.5">
                  <ActionButton
                    type="button"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 px-3 text-[11px]"
                  >
                    ← Sebelumnya
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 px-3 text-[11px]"
                  >
                    Berikutnya →
                  </ActionButton>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </DetailDrawer>
  );
}
