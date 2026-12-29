"use client";

import {
  CheckCircle2,
  Layers,
  Lock,
  Package,
  SlidersHorizontal,
  Sparkles,
} from "@craftelist/ui/primitives";
import type { StudioStepStatusMap, StudioStepVisualState } from "./studio-enh14-helpers";

interface StudioStepperBarProps {
  stepStates: StudioStepStatusMap;
  lineCount: number;
  isLaunched: boolean;
  canPromote: boolean;
  activeTab: string;
  onSelectTab: (tab: "target" | "lines" | "overhead") => void;
  onOpenPromote?: () => void;
}

function stepHint(
  id: "target" | "lines" | "overhead" | "ready",
  state: StudioStepVisualState,
  lineCount: number,
  isLaunched: boolean,
): string {
  if (id === "target") {
    return state === "done" ? "Identitas & skala lengkap" : "Nama, kategori, satuan & harga";
  }
  if (id === "lines") {
    return state === "done" ? `${lineCount} bahan aktif terhitung` : "Tambah min. 1 bahan / kemasan";
  }
  if (id === "overhead") {
    if (state === "done") return "Beban & fee sudah dicek";
    if (state === "needs_review") return "Perlu dicek sebelum simpan";
    return "Cek beban % & fee payment";
  }
  if (isLaunched) return "Tersedia di katalog aktif";
  if (state === "locked") return "Simpan draft dulu untuk rilis";
  if (state === "done") return "Klik untuk luncurkan ke katalog";
  return "Lengkapi langkah 1–3 & margin sehat";
}

/**
 * Unified interactive 4-step Product Studio navigation bar with 4 honest states:
 * `done` (green check), `needs_review` (amber dot), `pending` (neutral), `locked` (lock icon).
 */
export function StudioStepperBar({
  stepStates,
  lineCount,
  isLaunched,
  canPromote,
  activeTab,
  onSelectTab,
  onOpenPromote,
}: StudioStepperBarProps) {
  const steps = [
    { id: "target" as const, num: "1", label: "Identitas & Target", active: activeTab === "target", badge: null as string | null, Icon: Package, clickable: true, onClick: () => onSelectTab("target") },
    { id: "lines" as const, num: "2", label: "Komposisi & Harga", active: activeTab === "lines", badge: String(lineCount), Icon: Layers, clickable: true, onClick: () => onSelectTab("lines") },
    { id: "overhead" as const, num: "3", label: "Overhead & Fee Kanal", active: activeTab === "overhead", badge: null as string | null, Icon: SlidersHorizontal, clickable: true, onClick: () => onSelectTab("overhead") },
    {
      id: "ready" as const,
      num: "4",
      label: isLaunched ? "Sudah Dirilis" : "Siap Rilis",
      active: false,
      badge: null as string | null,
      Icon: Sparkles,
      clickable: Boolean(canPromote && onOpenPromote),
      onClick: () => onOpenPromote?.(),
    },
  ];

  return (
    <nav aria-label="Navigasi Tahapan Product Studio" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {steps.map((step) => {
        const { Icon } = step;
        const state = stepStates[step.id];
        const hint = stepHint(step.id, state, lineCount, isLaunched);
        const cardTone = step.active
          ? "border-[var(--primary)] bg-[var(--primary)]/12 shadow-sm ring-1 ring-[var(--primary)]/30"
          : state === "done"
            ? "border-[var(--success)]/40 bg-[var(--success-bg)]/30 hover:border-[var(--success)]/70"
            : state === "needs_review"
              ? "border-[var(--warning)]/45 bg-[var(--warning-bg)]/25 hover:border-[var(--warning)]/70"
              : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/45 hover:bg-[var(--surface-elevated)]/60";
        const iconTone = step.active
          ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
          : state === "done"
            ? "bg-[var(--success)]/15 text-[var(--success-fg)]"
            : state === "needs_review"
              ? "bg-[var(--warning)]/15 text-[var(--warning-fg)]"
              : "bg-[var(--surface-elevated)] text-[var(--text-muted)] group-hover:text-[var(--primary)]";

        return (
          <button
            key={step.id}
            type="button"
            disabled={!step.clickable}
            aria-current={step.active ? "step" : undefined}
            onClick={step.onClick}
            className={`group relative flex items-center gap-2.5 overflow-hidden rounded-2xl border px-3.5 py-2.5 text-left transition ${cardTone} ${step.clickable ? "cursor-pointer" : "cursor-default opacity-75"}`}
          >
            {step.active ? <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--primary)]" /> : null}
            <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${iconTone}`}>
              {state === "done" && !step.active ? (
                <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
              ) : state === "locked" ? (
                <Lock className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Icon className="h-4 w-4" aria-hidden="true" />
              )}
              {state === "needs_review" && !step.active ? (
                <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[var(--warning)] ring-2 ring-[var(--surface)]" />
              ) : null}
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-1.5">
                <span className={`truncate text-xs font-bold ${step.active ? "text-[var(--primary)]" : "text-[var(--text)]"}`}>
                  {step.num}. {step.label}
                </span>
                {step.badge !== null ? (
                  <span className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${step.active ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"}`}>
                    {step.badge}
                  </span>
                ) : null}
              </span>
              <span className="block truncate text-[10.5px] text-[var(--text-muted)]">{hint}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
