"use client";

import { formatIdr } from "@craftelist/ui/primitives";
import type { BatchMovementDto, ProductionBatchDetailDto } from "@/lib/f4-production-api";
import { formatCleanQty, getMovementTypeLabel } from "./production-utils";

function fmtTs(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" });
}

export function ProductionAuditTimeline({
  detail,
  canViewCosts,
}: {
  detail: ProductionBatchDetailDto;
  canViewCosts: boolean;
}) {
  const steps = [
    { label: "Dijadwalkan", actor: detail.created_by_name, ts: detail.created_at },
    ...(detail.started_at
      ? [{ label: "Dimulai", actor: detail.started_by_name, ts: detail.started_at }]
      : []),
    ...(detail.completed_at
      ? [
          {
            label: detail.status === "FAILED_WRITTEN_OFF" ? "Dicatat Gagal Total" : "Diselesaikan",
            actor: detail.completed_by_name,
            ts: detail.completed_at,
          },
        ]
      : []),
    ...(detail.cancelled_at
      ? [{ label: "Dibatalkan", actor: detail.cancelled_by_name, ts: detail.cancelled_at }]
      : []),
  ];

  const movements: BatchMovementDto[] = detail.movements ?? [];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
          Jejak Audit Batch
        </h3>
        <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs">
          {steps.map((s) => (
            <div key={s.label} className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text)]">{s.label}</span>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {s.actor ? `${s.actor} · ` : ""}
                {fmtTs(s.ts)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {movements.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Mutasi Stok FEFO Batch ({movements.length})
          </h3>
          <div className="space-y-1.5">
            {movements.map((m) => {
              const positive = Number(m.qty_delta) > 0;
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--text)]">
                      {m.item_name}{" "}
                      <span className="font-normal text-[var(--text-muted)]">
                        · {getMovementTypeLabel(m.movement_type)}
                      </span>
                    </p>
                    <p className="font-mono text-[10px] text-[var(--text-muted)]">
                      Lot: {m.lot_code} · SKU: {m.item_sku}
                    </p>
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums">
                    <p className={positive ? "font-bold text-[var(--success-fg)]" : "font-bold text-[var(--danger-fg)]"}>
                      {positive ? "+" : ""}
                      {formatCleanQty(m.qty_delta, 4)} {m.unit_code}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {canViewCosts && m.value_delta !== null && m.value_delta !== undefined
                        ? formatIdr(m.value_delta)
                        : "Terkunci (RBAC)"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
