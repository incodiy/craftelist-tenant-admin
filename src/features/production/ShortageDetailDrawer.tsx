"use client";

import Link from "next/link";
import {
  AlertTriangle,
  DetailDrawer,
  ExternalLink,
  formatIdr,
  ItemThumbnail,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { formatIndoDateShort } from "@/lib/date-utils";
import type { MaterialShortageItemDto } from "@/lib/f4-production-api";
import {
  buildPurchasePrefillHref,
  buildShortageBadge,
  formatCleanQty,
  getOrderStatusLabel,
} from "./production-utils";

export function ShortageDetailDrawer({
  item,
  sourceWarehouseName,
  outletId,
  dateTo,
  canViewCosts,
  onClose,
}: {
  item: MaterialShortageItemDto | null;
  sourceWarehouseName: string;
  outletId?: string;
  dateTo: string;
  canViewCosts: boolean;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      title={item ? item.item_name : "Detail Kekurangan Bahan"}
      subtitle={item ? `SKU: ${item.sku_code} · Satuan: ${item.base_unit_code}` : undefined}
      badge={
        item ? (
          <StatusBadge
            {...buildShortageBadge(
              item.shortage_qty,
              item.potential_demand_qty,
              item.eligible_stock_qty,
            )}
            dot
          />
        ) : null
      }
      maxWidthClass="max-w-xl"
      footer={
        item ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <Link
              href={buildPurchasePrefillHref(item.inventory_item_id, item.shortage_qty, outletId)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)] hover:opacity-90"
            >
              Beli Stok Bahan
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-9 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
            >
              Tutup
            </button>
          </div>
        ) : null
      }
    >
      {item ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/55 p-3">
            <ItemThumbnail
              src={item.image_url}
              alt={item.item_name}
              itemType="RAW_MATERIAL"
              size="lg"
            />
            <div>
              <p className="text-sm font-bold text-[var(--text)]">{item.item_name}</p>
              <p className="font-mono text-xs text-[var(--text-muted)]">
                Gudang sumber: {sourceWarehouseName}
              </p>
              {item.earliest_pickup_date ? (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Batas ambil PO terdekat: {formatIndoDateShort(item.earliest_pickup_date)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-[var(--text-muted)]">Kebutuhan Pasti</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                {formatCleanQty(item.confirmed_demand_qty, 4)} {item.base_unit_code}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-[var(--text-muted)]">Potensi PO</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                {formatCleanQty(item.potential_demand_qty, 4)} {item.base_unit_code}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-[var(--text-muted)]">
                Stok Layak (exp ≥ {formatIndoDateShort(item.earliest_pickup_date ?? dateTo)})
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                {formatCleanQty(item.eligible_stock_qty, 4)} {item.base_unit_code}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-[var(--text-muted)]">Kurang Pasti (Kronologis)</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--danger-fg)]">
                {formatCleanQty(item.shortage_qty, 4)} {item.base_unit_code}
              </p>
            </div>
          </div>

          {item.has_expired_stock_excluded ? (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 px-3.5 py-2.5 text-xs text-[var(--danger-fg)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Terdapat{" "}
                <strong className="font-mono">
                  {formatCleanQty(item.expired_excluded_qty, 4)} {item.base_unit_code}
                </strong>{" "}
                lot yang kedaluwarsa sebelum tanggal ambil PO sehingga otomatis dikecualikan.
              </p>
            </div>
          ) : null}

          {item.substitution_candidates.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Alternatif Substitusi M:N ({item.substitution_candidates.length})
              </h3>
              <div className="space-y-1.5">
                {item.substitution_candidates.map((cand) => (
                  <div
                    key={`${cand.group_code}-${cand.item_id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text)]">{cand.item_name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {cand.group_name} · SKU {cand.sku_code}
                      </p>
                    </div>
                    <div className="text-right font-mono text-[11px] tabular-nums">
                      <p className={Number(cand.available_qty) > 0 ? "font-bold text-[var(--success-fg)]" : "text-[var(--text-muted)]"}>
                        Stok {formatCleanQty(cand.available_qty, 2)} {cand.unit_code}
                      </p>
                      {canViewCosts && cand.reference_unit_cost ? (
                        <p className="text-[10px] text-[var(--text-muted)]">
                          Ref {formatIdr(cand.reference_unit_cost)}/{cand.unit_code}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {item.contributing_orders.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Pesanan Pre-Order Pemicu ({item.contributing_orders.length})
              </h3>
              <div className="space-y-1.5">
                {item.contributing_orders.map((ord, idx) => (
                  <Link
                    key={`${ord.order_id}-${ord.source_kind}-${idx}`}
                    href={`/orders/${ord.order_id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs transition hover:border-[var(--primary)]"
                  >
                    <div>
                      <p className="font-mono font-bold text-[var(--primary)]">{ord.order_no}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {getOrderStatusLabel(ord.order_status)} · Ambil{" "}
                        {formatIndoDateShort(ord.pickup_date)} ·{" "}
                        {ord.source_kind === "MODIFIER" ? "Modifier PO" : "Resep Utama"}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                      {formatCleanQty(ord.demand_qty, 4)} {item.base_unit_code}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}
