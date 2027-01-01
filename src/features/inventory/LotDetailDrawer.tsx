"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ActionButton,
  DetailDrawer,
  EmptyState,
  ErrorState,
  formatIdr,
  ItemThumbnail,
  MapPin,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getInventoryLotDetail } from "@/lib/f4-api";
import {
  compareDecimalStringsSafe,
  formatCostOrLocked,
  formatHumanDateTime,
  formatQty,
  getExpiryState,
  ITEM_TYPE_LABEL,
  LOT_SOURCE_META,
  MOVEMENT_TYPE_LABEL,
  TEMP_ZONE_LABEL,
  WRITEOFF_CONTEXT_LABEL,
} from "./inventory-labels";

interface LotDetailDrawerProps {
  auth: TenantAuthOptions;
  lotId: string | null;
  todayIso?: string;
  onClose: () => void;
  onRequestWriteOff?: (lotId: string) => void;
}

export function LotDetailDrawer({
  auth,
  lotId,
  todayIso,
  onClose,
  onRequestWriteOff,
}: LotDetailDrawerProps) {
  const q = useQuery({
    queryKey: ["tenant", "lot-detail", auth.tenantId, lotId],
    queryFn: () => getInventoryLotDetail(auth, lotId!),
    enabled: Boolean(auth.token && auth.tenantId && lotId),
  });

  const d = q.data?.data;
  const srcMeta = d ? LOT_SOURCE_META[d.source_type] ?? { label: d.source_type, tone: "info" as const } : null;
  const exp = d ? getExpiryState(d.expiry_date, todayIso) : null;

  return (
    <DetailDrawer
      open={Boolean(lotId)}
      onClose={onClose}
      title={d ? `Lot ${d.lot_code}` : "Detail Lot FEFO"}
      subtitle={d ? `${d.item_sku} · ${d.item_name}` : "Memuat silsilah & riwayat mutasi lot..."}
      badge={srcMeta ? <StatusBadge label={srcMeta.label} tone={srcMeta.tone} dot /> : null}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          {d && onRequestWriteOff && compareDecimalStringsSafe(d.qty_remaining, "0") > 0 ? (
            <ActionButton
              type="button"
              variant="danger"
              onClick={() => {
                onClose();
                onRequestWriteOff(d.id);
              }}
            >
              Catat Write-Off Lot Ini
            </ActionButton>
          ) : null}
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        </>
      }
    >
      {q.isLoading ? (
        <div className="space-y-3">
          <SkeletonBlock className="h-24 w-full" />
          <SkeletonBlock className="h-44 w-full" />
        </div>
      ) : null}
      {q.isError ? <ErrorState message={q.error.message} onRetry={() => void q.refetch()} /> : null}

      {d ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4">
            <ItemThumbnail src={d.image_url} alt={d.item_name} itemType={d.item_type} size="lg" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-bold text-[var(--text)]">{d.item_name}</p>
                <StatusBadge label={ITEM_TYPE_LABEL[d.item_type] ?? d.item_type} tone="neutral" />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                SKU <span className="font-mono text-[var(--text)]">{d.item_sku}</span> · Satuan dasar:{" "}
                <strong className="text-[var(--text)]">
                  {d.base_unit_name} ({d.base_unit_code})
                </strong>
              </p>
              <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                <span>
                  {d.storage_location_name} · {d.warehouse_name} · {d.outlet_name}
                  {d.temperature_zone ? ` (${TEMP_ZONE_LABEL[d.temperature_zone] ?? d.temperature_zone})` : ""}
                </span>
              </p>
            </div>
          </div>

          <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-4">
            <h3 className="text-sm font-bold text-[var(--text)]">Kalkulasi Nilai Stok &amp; Silsilah</h3>
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[var(--text-muted)]">Qty Awal</p>
                <p className="mt-0.5 font-mono font-bold tabular-nums">{formatQty(d.qty_initial, d.base_unit_code)}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Sisa Qty</p>
                <p className="mt-0.5 font-mono font-bold text-[var(--primary)] tabular-nums">
                  {formatQty(d.qty_remaining, d.base_unit_code)}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Biaya / {d.base_unit_code}</p>
                <p className="mt-0.5 font-mono font-bold tabular-nums">
                  {formatCostOrLocked(d.actual_unit_cost, d.cost_visible, formatIdr)}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Nilai Sisa</p>
                <p className="mt-0.5 font-mono font-bold tabular-nums">
                  {formatCostOrLocked(d.remaining_value, d.cost_visible, formatIdr)}
                </p>
              </div>
            </div>
            {d.cost_visible && d.actual_unit_cost !== null && d.remaining_value !== null ? (
              <div className="rounded-xl border border-[var(--border)]/70 bg-[var(--surface)]/70 px-3 py-2 text-xs text-[var(--text-muted)]">
                <strong className="text-[var(--text)]">Cara hitung:</strong>{" "}
                <span className="font-mono tabular-nums">
                  {formatQty(d.qty_remaining, d.base_unit_code)} × {formatIdr(d.actual_unit_cost)}/{d.base_unit_code} ≈{" "}
                  {formatIdr(d.remaining_value)}
                </span>{" "}
                (Nilai awal batch: {formatCostOrLocked(d.initial_total_value, d.cost_visible, formatIdr)}).
              </div>
            ) : null}
            <div className="flex flex-wrap gap-3 text-xs text-[var(--text-muted)]">
              <span>
                Asal data:{" "}
                <strong className="font-mono text-[var(--text)]">
                  {d.source_ref_code ?? srcMeta?.label ?? "-"}
                </strong>
              </span>
              {d.supplier_name ? (
                <span>
                  Supplier: <strong className="text-[var(--text)]">{d.supplier_name}</strong>
                </span>
              ) : null}
              <span>
                Kedaluwarsa:{" "}
                <strong className="text-[var(--text)]">{d.expiry_date ?? "Tanpa batas"}</strong>{" "}
                {exp && exp.kind !== "ok" && exp.kind !== "none" ? (
                  <StatusBadge label={exp.label} tone={exp.kind === "expired" ? "danger" : "warning"} />
                ) : null}
              </span>
            </div>
          </section>

          {d.write_offs.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--text)]">Riwayat Write-Off ({d.write_offs.length})</h3>
              {d.write_offs.map((w) => (
                <div
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-bg)]/30 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--text)]">
                      {w.waste_reason_name} · {WRITEOFF_CONTEXT_LABEL[w.source_context] ?? w.source_context}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {formatHumanDateTime(w.created_at)}
                      {w.notes ? ` · ${w.notes}` : ""}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-bold text-[var(--danger-fg)]">-{formatQty(w.qty_written_off, d.base_unit_code)}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {formatCostOrLocked(w.value_written_off, d.cost_visible, formatIdr)}
                    </p>
                  </div>
                </div>
              ))}
            </section>
          ) : null}

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[var(--text)]">
              Riwayat Mutasi Stok ({d.movements.length})
            </h3>
            {d.movements.length === 0 ? (
              <EmptyState title="Belum ada mutasi" description="Seluruh pergerakan masuk/keluar lot akan tercatat di sini." />
            ) : (
              <div className="space-y-2">
                {d.movements.map((m) => {
                  const meta = MOVEMENT_TYPE_LABEL[m.movement_type] ?? { label: m.movement_type, tone: "neutral" as const };
                  const isOut = compareDecimalStringsSafe(m.qty_delta, "0") < 0;
                  return (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 px-3 py-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge label={meta.label} tone={meta.tone} />
                          {m.actor_name ? (
                            <span className="text-[var(--text-muted)]">oleh {m.actor_name}</span>
                          ) : null}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">{formatHumanDateTime(m.created_at)}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className={`font-bold ${isOut ? "text-[var(--danger-fg)]" : "text-[var(--success-fg)]"}`}>
                          {isOut ? "" : "+"}
                          {formatQty(m.qty_delta, d.base_unit_code)}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {formatCostOrLocked(m.value_delta, d.cost_visible, formatIdr)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </DetailDrawer>
  );
}
