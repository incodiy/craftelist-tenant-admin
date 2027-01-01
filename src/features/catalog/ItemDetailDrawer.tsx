"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  DetailDrawer,
  ErrorState,
  ItemThumbnail,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import type { InventoryItemDto } from "@/lib/inventory-items-api";
import { formatCleanDecimal, formatFriendlyUnitLabel, formatRpRounded, formatUnitCostRp, SUBSTITUTION_TIER_META } from "@/lib/number-format";
import { getItemPriceIntelligence } from "@/lib/product-studio-api";
import { ITEM_TYPE_META } from "./catalog-utils";

interface ItemDetailDrawerProps {
  item: InventoryItemDto | null;
  auth: TenantAuthOptions;
  canViewCosts: boolean;
  canManageCatalog: boolean;
  onClose: () => void;
}

export function ItemDetailDrawer({
  item,
  auth,
  canViewCosts,
  canManageCatalog,
  onClose,
}: ItemDetailDrawerProps) {
  const intelQ = useQuery({
    queryKey: ["tenant", "price-intel", auth.tenantId, item?.id, "drawer"],
    queryFn: () => getItemPriceIntelligence(auth, item!.id, 180),
    enabled: Boolean(item?.id && canViewCosts && auth.token && auth.tenantId),
  });

  if (!item) return null;
  const meta = ITEM_TYPE_META[item.item_type] ?? { label: item.item_type, tone: "neutral" as const };
  const unitLabel = formatFriendlyUnitLabel(item.base_unit_code, item.base_unit_name);
  const unitCode = item.base_unit_code ?? "unit";

  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      title={item.name}
      subtitle={`SKU ${item.sku_code} · ${meta.label}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center gap-3">
          <ItemThumbnail src={item.image_url} alt={item.name} itemType={item.item_type} size="lg" />
          <div className="space-y-1">
            <StatusBadge label={meta.label} tone={meta.tone} dot />
            <p className="font-mono text-xs font-bold text-[var(--primary)]">{item.sku_code}</p>
            <p className="text-[11px] text-[var(--text-muted)]">Satuan Dasar: {unitLabel}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
          <div>
            <dt className="text-[11px] text-[var(--text-muted)]">Biaya Acuan / {unitCode}</dt>
            <dd className="mt-0.5 font-mono font-bold tabular-nums text-[var(--text)]">
              {item.cost_visible && item.reference_unit_cost !== null
                ? formatUnitCostRp(item.reference_unit_cost)
                : "Terkunci (RBAC)"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--text-muted)]">Isi per Kemasan Beli</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {formatCleanDecimal(item.pack_size_base_qty, 2)} {unitCode}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--text-muted)]">Batas Stok Minimum</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {formatCleanDecimal(item.min_stock_alert, 2)} {unitCode}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--text-muted)]">Umur Simpan Default</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {item.default_shelf_life_days != null ? `${item.default_shelf_life_days} hari` : "-"}
            </dd>
          </div>
        </dl>

        <div className="space-y-2">
          <p className="font-bold text-[var(--text)]">Grup Substitusi (M:N)</p>
          {(item.substitution_groups?.length ?? 0) === 0 ? (
            <p className="text-[11px] text-[var(--text-muted)]">Belum tergabung dalam grup substitusi.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(item.substitution_groups ?? []).map((sg) => {
                const tm = SUBSTITUTION_TIER_META[sg.quality_tier];
                return (
                  <span key={sg.id} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px]">
                    <span className="font-semibold text-[var(--text)]">{sg.name}</span>
                    {sg.is_default ? <StatusBadge label="Default" tone="info" /> : null}
                    <StatusBadge label={tm?.label ?? sg.quality_tier} tone={tm?.tone ?? "neutral"} />
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {canViewCosts ? (
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <p className="font-bold text-[var(--text)]">Intelijen Harga &amp; Penawaran Pemasok</p>
            {intelQ.isLoading ? (
              <SkeletonBlock className="h-20 rounded-xl" />
            ) : intelQ.isError ? (
              <ErrorState message={intelQ.error.message} onRetry={() => void intelQ.refetch()} />
            ) : intelQ.data?.data ? (
              <div className="space-y-2">
                <p className="text-[11px] text-[var(--text-muted)]">
                  Histori PO 180 hr: {intelQ.data.data.po_history.po_sample_count} transaksi
                  {intelQ.data.data.po_history.latest_po_unit_cost
                    ? ` · Terakhir ${formatUnitCostRp(intelQ.data.data.po_history.latest_po_unit_cost)}/${unitCode}`
                    : ""}
                </p>
                {intelQ.data.data.supplier_quotes.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)]">Belum ada penawaran supplier aktif.</p>
                ) : (
                  <div className="space-y-1.5">
                    {intelQ.data.data.supplier_quotes.slice(0, 5).map((q) => (
                      <div key={q.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px]">
                        <span className="truncate font-semibold text-[var(--text)]">{q.supplier_name}</span>
                        <span className="shrink-0 font-mono tabular-nums text-[var(--text-muted)]">
                          {formatRpRounded(q.pack_price)} / {formatCleanDecimal(q.pack_size_base_qty)} {q.base_unit_code}
                          {" → "}
                          <strong className="text-[var(--text)]">{formatUnitCostRp(q.unit_price_base)}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {canManageCatalog ? (
          <div className="flex gap-2 border-t border-[var(--border)] pt-3">
            <Link
              href={`/catalog/items/${item.id}/edit`}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
            >
              Edit Item Lengkap
            </Link>
            <Link
              href={`/catalog/items/create?duplicate=${item.id}`}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
            >
              Duplikasi
            </Link>
          </div>
        ) : null}
      </div>
    </DetailDrawer>
  );
}
