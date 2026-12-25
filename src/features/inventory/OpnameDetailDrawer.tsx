"use client";

import {
  ActionButton,
  DetailDrawer,
  formatIdr,
  ItemThumbnail,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { StockOpnameDto } from "@/lib/f6a-api";
import {
  formatHumanDateTime,
  formatQty,
  ITEM_TYPE_LABEL,
  OPNAME_STATUS_META,
} from "./inventory-labels";

interface OpnameDetailDrawerProps {
  opname: StockOpnameDto | null;
  canPost: boolean;
  onClose: () => void;
  onRequestPost: (opname: StockOpnameDto) => void;
}

export function OpnameDetailDrawer({
  opname,
  canPost,
  onClose,
  onRequestPost,
}: OpnameDetailDrawerProps) {
  const meta = opname
    ? OPNAME_STATUS_META[opname.status] ?? { label: opname.status, tone: "neutral" as const }
    : null;

  return (
    <DetailDrawer
      open={Boolean(opname)}
      onClose={onClose}
      title={opname ? `Sesi Opname ${opname.opname_code}` : "Detail Stock Opname"}
      subtitle={opname ? `${opname.warehouse_name} · ${opname.outlet_name}` : undefined}
      badge={meta ? <StatusBadge label={meta.label} tone={meta.tone} dot /> : null}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          {opname && canPost && opname.status === "DRAFT" ? (
            <ActionButton
              type="button"
              onClick={() => {
                onClose();
                onRequestPost(opname);
              }}
            >
              Posting Penyesuaian
            </ActionButton>
          ) : null}
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        </>
      }
    >
      {opname ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
              <p className="text-[var(--text-muted)]">Dibuat</p>
              <p className="mt-1 font-semibold text-[var(--text)]">{formatHumanDateTime(opname.created_at)}</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
              <p className="text-[var(--text-muted)]">Lot Selisih Kurang</p>
              <p className="mt-1 font-mono text-base font-bold text-[var(--danger-fg)] tabular-nums">
                {opname.shortage_line_count}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3">
              <p className="text-[var(--text-muted)]">Dampak Nilai Total</p>
              <p className="mt-1 font-mono text-base font-bold tabular-nums">
                {formatIdr(opname.total_variance_value)}
              </p>
            </div>
          </div>

          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--text)]">
              Rincian Hitung Fisik per Lot ({opname.lines.length})
            </h3>
            {opname.lines.map((ln) => {
              const v = Number(ln.variance_qty);
              const tone = v < 0 ? "danger" : v > 0 ? "info" : "success";
              return (
                <div
                  key={ln.id}
                  className="flex flex-wrap items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3"
                >
                  <ItemThumbnail
                    src={ln.image_url}
                    alt={ln.item_name}
                    itemType={ln.item_type}
                    size="md"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text)]">{ln.item_name}</p>
                      <StatusBadge label={ITEM_TYPE_LABEL[ln.item_type] ?? ln.item_type} tone="neutral" />
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Lot: <span className="font-mono text-[var(--primary)]">{ln.lot_code}</span> · Lokasi:{" "}
                      {ln.storage_location_name}
                    </p>
                    <p className="font-mono text-xs tabular-nums">
                      Sistem {formatQty(ln.system_qty, ln.base_unit_code)} → Fisik{" "}
                      <strong>{formatQty(ln.counted_qty, ln.base_unit_code)}</strong>
                    </p>
                    {ln.waste_reason_name ? (
                      <p className="text-[11px] text-[var(--danger-fg)]">Alasan waste: {ln.waste_reason_name}</p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge
                      label={
                        v === 0
                          ? "Sesuai"
                          : `${v > 0 ? "+" : ""}${formatQty(ln.variance_qty, ln.base_unit_code)}`
                      }
                      tone={tone}
                    />
                    <p className="mt-1 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {formatIdr(ln.value_delta)}
                    </p>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      ) : null}
    </DetailDrawer>
  );
}
