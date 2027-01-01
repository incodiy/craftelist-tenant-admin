"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  ActionButton,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  DetailDrawer,
  ErrorState,
  ExternalLink,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  MoneyText,
  Pencil,
  Play,
  SkeletonBlock,
  StatusBadge,
  XCircle,
} from "@craftelist/ui/primitives";
import type { ProductionPermissionsState } from "@/hooks/useProductionPermissions";
import type { TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort } from "@/lib/date-utils";
import {
  checkProductionBatchStock,
  getProductionBatchDetail,
  type ProductionBatchDto,
} from "@/lib/f4-production-api";
import { ProductionAuditTimeline } from "./ProductionAuditTimeline";
import {
  BATCH_STATUS_META,
  formatCleanQty,
  getOrderStatusLabel,
} from "./production-utils";

export function ProductionBatchDetailDrawer({
  auth,
  perms,
  batchId,
  onClose,
  onStart,
  onComplete,
  onCancel,
  mutating,
}: {
  auth: TenantAuthOptions;
  perms: ProductionPermissionsState;
  batchId: string | null;
  onClose: () => void;
  onStart: (batch: ProductionBatchDto) => void;
  onComplete: (batch: ProductionBatchDto) => void;
  onCancel: (batch: ProductionBatchDto) => void;
  mutating?: boolean;
}) {
  const detailQ = useQuery({
    queryKey: ["tenant", "production-batch-detail", auth.tenantId, batchId],
    queryFn: () => getProductionBatchDetail(auth, batchId!),
    enabled: Boolean(batchId && auth.token && auth.tenantId),
  });

  const detail = detailQ.data?.data;
  const checkQ = useQuery({
    queryKey: ["tenant", "production-batch-stock", auth.tenantId, batchId],
    queryFn: () => checkProductionBatchStock(auth, batchId!),
    enabled: Boolean(
      batchId &&
        auth.token &&
        auth.tenantId &&
        (detail?.status === "PLANNED" || detail?.status === "IN_PROGRESS"),
    ),
  });

  const statusMeta = detail ? BATCH_STATUS_META[detail.status] : null;
  const canViewCosts = perms.canViewCosts && (detail?.cost_visible ?? true);
  const canManage = perms.canManageProduction;

  return (
    <DetailDrawer
      open={Boolean(batchId)}
      onClose={onClose}
      title={detail ? detail.batch_code : "Detail Batch Produksi"}
      subtitle={detail ? `${detail.recipe_name} · ${detail.outlet_name}` : undefined}
      badge={
        statusMeta ? <StatusBadge label={statusMeta.label} tone={statusMeta.tone} dot /> : null
      }
      maxWidthClass="max-w-2xl"
      footer={
        detail ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {detail.status === "PLANNED" ? (
                <>
                  <ActionButton
                    variant="secondary"
                    onClick={() => void checkQ.refetch()}
                    disabled={checkQ.isFetching}
                  >
                    <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Cek Ulang Stok
                  </ActionButton>
                  {canManage ? (
                    <>
                      <Link
                        href={`/production/batches/${detail.id}/edit`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Link>
                      <ActionButton variant="primary" onClick={() => onStart(detail)} loading={mutating}>
                        <Play className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Mulai Produksi
                      </ActionButton>
                      <ActionButton variant="danger" onClick={() => onCancel(detail)} disabled={mutating}>
                        <XCircle className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Batalkan
                      </ActionButton>
                    </>
                  ) : null}
                </>
              ) : null}
              {detail.status === "IN_PROGRESS" && canManage ? (
                <>
                  <ActionButton variant="primary" onClick={() => onComplete(detail)} disabled={mutating}>
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Selesaikan Batch
                  </ActionButton>
                  <ActionButton variant="danger" onClick={() => onCancel(detail)} disabled={mutating}>
                    <XCircle className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Batalkan
                  </ActionButton>
                </>
              ) : null}
            </div>
            <ActionButton variant="secondary" onClick={onClose}>
              Tutup
            </ActionButton>
          </div>
        ) : (
          <ActionButton variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        )
      }
    >
      {detailQ.isLoading ? (
        <div className="space-y-3">
          <SkeletonBlock className="h-20 w-full" />
          <SkeletonBlock className="h-28 w-full" />
          <SkeletonBlock className="h-24 w-full" />
        </div>
      ) : null}

      {detailQ.isError ? (
        <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />
      ) : null}

      {detail ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/55 p-3.5">
            <ItemThumbnail
              src={detail.image_url}
              alt={detail.output_item_name}
              itemType="FINISHED_GOOD"
              size="lg"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-bold text-[var(--text)]">{detail.output_item_name}</p>
              <p className="font-mono text-xs text-[var(--text-muted)]">
                SKU: {detail.output_sku} · Resep: {detail.recipe_name}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Outlet: <span className="font-medium text-[var(--text)]">{detail.outlet_name}</span>
              </p>
              {statusMeta ? (
                <p className="text-[11px] text-[var(--text-muted)]">{statusMeta.description}</p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">Multiplier</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                {formatCleanQty(detail.multiplier, 2)}×
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">Target / Aktual</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--text)]">
                {formatCleanQty(detail.expected_yield_qty, 2)} /{" "}
                {detail.actual_yield_qty !== null && detail.actual_yield_qty !== undefined
                  ? formatCleanQty(detail.actual_yield_qty, 2)
                  : "—"}{" "}
                <span className="text-[10px] font-normal text-[var(--text-muted)]">
                  {detail.base_unit_code}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <span>Biaya Bahan</span>
                <InfoTooltip
                  title="Direct COGS Aktual"
                  content="Total biaya bahan FEFO yang terpotong saat selesai (termasuk modifier PO jika ada). HPP/unit lot barang jadi dihitung murni dari bahan resep."
                />
              </div>
              <p className="mt-0.5 font-mono text-sm font-bold">
                {canViewCosts && detail.total_actual_material_cost != null ? (
                  <MoneyText value={detail.total_actual_material_cost} />
                ) : (
                  <span className="text-xs italic text-[var(--text-muted)]">Terkunci (RBAC)</span>
                )}
              </p>
              {canViewCosts && Number(detail.modifier_material_cost ?? 0) > 0 ? (
                <p className="text-[10px] text-[var(--text-muted)]">
                  Mod PO: {formatIdr(detail.modifier_material_cost ?? "0")}
                </p>
              ) : null}
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">
                {detail.status === "FAILED_WRITTEN_OFF" ? "Beban Waste" : "HPP/Unit Lot"}
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold">
                {canViewCosts ? (
                  <MoneyText
                    value={
                      detail.status === "FAILED_WRITTEN_OFF"
                        ? (detail.waste_spoilage_expense ?? "0")
                        : (detail.unit_direct_cogs ?? "0")
                    }
                  />
                ) : (
                  <span className="text-xs italic text-[var(--text-muted)]">Terkunci (RBAC)</span>
                )}
              </p>
            </div>
          </div>

          {detail.output_lot_code ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--success)]/30 bg-[var(--success-bg)]/45 px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-semibold text-[var(--success-fg)]">Lot Hasil Produksi Diterbitkan</p>
                <p className="font-mono text-[11px] text-[var(--text)]">{detail.output_lot_code}</p>
              </div>
              <Link
                href={`/inventory?tab=lots&search=${encodeURIComponent(detail.output_lot_code)}`}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--primary)]/50"
              >
                Lihat di Lot FEFO
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          {detail.waste_reason_name ? (
            <div className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/45 px-3.5 py-2.5 text-xs">
              <p className="font-semibold text-[var(--danger-fg)]">Alasan Gagal Produksi</p>
              <p className="mt-0.5 text-[var(--text)]">{detail.waste_reason_name}</p>
            </div>
          ) : null}

          {detail.notes ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs">
              <p className="font-semibold text-[var(--text)]">Catatan Dapur</p>
              <p className="mt-0.5 whitespace-pre-line text-[var(--text-muted)]">{detail.notes}</p>
            </div>
          ) : null}

          {detail.substitutions.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Substitusi Bahan
              </h3>
              <div className="space-y-1.5">
                {detail.substitutions.map((s) => (
                  <div
                    key={s.group_or_sku}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-[var(--text-muted)]">{s.group_or_sku}</span>
                    <span className="font-semibold text-[var(--text)]">
                      {s.replacement_item_name} ({s.replacement_sku})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {detail.linked_orders.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Pre-Order Tertaut ({detail.linked_orders.length})
              </h3>
              <div className="space-y-1.5">
                {detail.linked_orders.map((lo) => (
                  <Link
                    key={lo.id}
                    href={`/orders/${lo.order_id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs hover:border-[var(--primary)]"
                  >
                    <div>
                      <p className="font-mono font-bold text-[var(--primary)]">{lo.order_no}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {lo.variant_name} · {getOrderStatusLabel(lo.order_status)}
                        {lo.pickup_date ? ` · Ambil ${formatIndoDateShort(lo.pickup_date)}` : ""}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                      Alokasi: {formatCleanQty(lo.allocated_qty, 2)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {detail.status === "PLANNED" || detail.status === "IN_PROGRESS" ? (
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-[var(--text)]">Kesiapan Stok Bahan (FEFO)</h3>
                  {checkQ.data?.data.source_warehouse_name ? (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Gudang sumber: {checkQ.data.data.source_warehouse_name}
                      {canViewCosts && checkQ.data.data.estimated_material_cost != null
                        ? ` · Est. bahan: ${formatIdr(checkQ.data.data.estimated_material_cost)}`
                        : ""}
                    </p>
                  ) : null}
                </div>
                {checkQ.data?.data ? (
                  <StatusBadge
                    label={checkQ.data.data.all_sufficient ? "Semua Cukup" : "Ada Kekurangan"}
                    tone={checkQ.data.data.all_sufficient ? "success" : "danger"}
                    dot
                  />
                ) : null}
              </div>

              {checkQ.isLoading ? <SkeletonBlock className="h-16 w-full" /> : null}
              {checkQ.isError ? (
                <ErrorState message={checkQ.error.message} onRetry={() => void checkQ.refetch()} />
              ) : null}

              {checkQ.data?.data.has_expired_lots ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 px-3 py-2 text-[11px] text-[var(--danger-fg)]">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Terdapat lot kedaluwarsa yang diblokir otomatis dari perhitungan stok layak (SP-02).
                  </span>
                  <Link
                    href="/inventory?tab=lots&status=expired"
                    className="rounded-md border border-[var(--danger)]/40 bg-[var(--surface)] px-2 py-1 font-semibold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                  >
                    Catat Write-Off
                  </Link>
                </div>
              ) : null}

              {checkQ.data?.data.items.map((it) => (
                <div
                  key={it.inventory_item_id}
                  className="space-y-1 rounded-lg border border-[var(--border)]/60 bg-[var(--surface)] px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[var(--text)]">{it.item_name}</p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">{it.sku_code}</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="text-right font-mono text-[11px] tabular-nums">
                        <p className="text-[var(--text)]">
                          Butuh {formatCleanQty(it.required_qty, 2)} {it.base_unit_code}
                        </p>
                        <p className="text-[var(--text-muted)]">
                          Layak {formatCleanQty(it.available_non_expired_qty, 2)} {it.base_unit_code}
                          {it.has_expired_lot
                            ? ` · Exp ${formatCleanQty(it.expired_qty, 2)} ${it.base_unit_code}`
                            : ""}
                        </p>
                      </div>
                      <StatusBadge
                        label={it.status === "CUKUP" ? "Cukup" : "Kurang"}
                        tone={it.status === "CUKUP" ? "success" : "danger"}
                        dot
                      />
                    </div>
                  </div>
                  {it.status === "BELI" && it.substitution_candidates.length > 0 ? (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Alternatif M:N tersedia:{" "}
                      {it.substitution_candidates
                        .map((c) => `${c.item_name} (${formatCleanQty(c.available_qty, 2)} ${c.unit_code})`)
                        .join(", ")}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          <ProductionAuditTimeline detail={detail} canViewCosts={canViewCosts} />
        </div>
      ) : null}
    </DetailDrawer>
  );
}
