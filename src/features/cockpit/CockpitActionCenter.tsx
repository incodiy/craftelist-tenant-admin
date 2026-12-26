"use client";

import {
  AlertTriangle,
  CraftSlidingTabs,
  DetailDrawer,
  EmptyState,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import Link from "next/link";
import { useState } from "react";
import type { CockpitAlertItem, CockpitAlertsSummary } from "@/lib/cockpit-api";
import { ALERT_CATEGORY_META } from "./cockpit-utils";

type SeverityFilter = "ALL" | "CRITICAL" | "WARN";

export interface CockpitActionCenterProps {
  alerts: CockpitAlertItem[];
  summary: CockpitAlertsSummary;
}

function AlertRowCard({ al }: { al: CockpitAlertItem }) {
  const meta = ALERT_CATEGORY_META[al.category] ?? {
    label: al.category.replace(/_/g, " "),
    href: "/inventory",
    cta: "Tinjau",
  };
  const isCritical = al.severity === "CRITICAL";
  return (
    <div
      className={`rounded-xl border p-3 text-xs transition ${
        isCritical
          ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/35"
          : "border-[var(--border)] bg-[var(--surface-elevated)]/55"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              {meta.label}
            </span>
            {al.outlet_name ? (
              <span className="text-[10px] text-[var(--text-muted)]">· {al.outlet_name}</span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate font-bold text-[var(--text)]">{al.title}</p>
        </div>
        <StatusBadge
          label={isCritical ? "Kritis" : "Peringatan"}
          tone={isCritical ? "danger" : "warning"}
        />
      </div>
      <p className="mt-1 leading-relaxed text-[var(--text-muted)]">{al.message}</p>
      {al.recommended_action ? (
        <p className="mt-1 text-[11px] text-[var(--text)]/80">{al.recommended_action}</p>
      ) : null}
      <div className="mt-2 flex justify-end">
        <Link
          href={meta.href}
          className="inline-flex min-h-7 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:border-[var(--primary)] hover:bg-[var(--primary)]/10"
        >
          {meta.cta} →
        </Link>
      </div>
    </div>
  );
}

export function CockpitActionCenter({ alerts, summary }: CockpitActionCenterProps) {
  const [filter, setFilter] = useState<SeverityFilter>("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = alerts.filter((a) =>
    filter === "ALL" ? true : filter === "CRITICAL" ? a.severity === "CRITICAL" : a.severity !== "CRITICAL",
  );
  const ordered = [...filtered].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === "CRITICAL" ? -1 : 1,
  );
  const inlineItems = ordered.slice(0, 5);

  return (
    <div id="cockpit-action-center">
      <SurfaceCard className="min-w-0 space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 text-[var(--warning-fg)]" />
          <h2 className="text-sm font-bold text-[var(--text)]">Action Center</h2>
        </div>
        <StatusBadge
          label={`${summary.total} aktif`}
          tone={summary.critical > 0 ? "danger" : summary.total > 0 ? "warning" : "success"}
        />
      </div>

        <CraftSlidingTabs
          ariaLabel="Filter Tingkat Peringatan"
          activeId={filter}
          onChange={(v) => setFilter(v as SeverityFilter)}
          tabs={[
            { id: "ALL", label: `Semua (${summary.total})` },
            { id: "CRITICAL", label: `Kritis (${summary.critical})` },
            { id: "WARN", label: `Peringatan (${summary.warn})` },
          ]}
        />

      {ordered.length === 0 ? (
        <EmptyState
          title="Tidak ada peringatan"
          description="Stok, lot FEFO, dan margin harga jual dalam kondisi aman."
        />
      ) : (
        <div className="space-y-2.5">
          {inlineItems.map((al, i) => (
            <AlertRowCard key={`${al.category}-${al.entity_id}-${i}`} al={al} />
          ))}
          {ordered.length > inlineItems.length ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 py-2 text-xs font-semibold text-[var(--primary)] transition hover:border-[var(--primary)]/50"
            >
              Lihat Semua Peringatan ({ordered.length})
            </button>
          ) : null}
        </div>
      )}

      <DetailDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Semua Peringatan Aktif (${ordered.length})`}
        subtitle="Daftar lengkap tanpa pemotongan — selesaikan item Kritis terlebih dahulu."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-2.5">
          {ordered.map((al, i) => (
            <AlertRowCard key={`modal-${al.category}-${al.entity_id}-${i}`} al={al} />
          ))}
        </div>
      </DetailDrawer>
      </SurfaceCard>
    </div>
  );
}
