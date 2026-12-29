"use client";

import {
  CheckCircle2,
  Layers,
  Package,
  SlidersHorizontal,
  Sparkles,
} from "@craftelist/ui/primitives";

interface StudioStepperBarProps {
  hasIdentity: boolean;
  hasLines: boolean;
  lineCount: number;
  hasPrice: boolean;
  isHealthyMargin: boolean;
  isLaunched: boolean;
  canPromote: boolean;
  activeTab: string;
  onSelectTab: (tab: "target" | "lines" | "overhead") => void;
  onOpenPromote?: () => void;
}

/**
 * Unified interactive 4-step Product Studio navigation bar (replaces duplicate tab row).
 * Shows domain icons, live ingredient count, completion checks, and direct step switching.
 */
export function StudioStepperBar({
  hasIdentity,
  hasLines,
  lineCount,
  hasPrice,
  isHealthyMargin,
  isLaunched,
  canPromote,
  activeTab,
  onSelectTab,
  onOpenPromote,
}: StudioStepperBarProps) {
  const readyDone = isLaunched || (hasIdentity && hasLines && hasPrice && isHealthyMargin);

  const steps = [
    {
      id: "target" as const,
      num: "1",
      label: "Identitas & Target",
      hint: hasIdentity ? "Identitas & skala lengkap" : "Nama, kategori, satuan & harga",
      done: hasIdentity,
      active: activeTab === "target",
      badge: null as string | null,
      Icon: Package,
      clickable: true,
      onClick: () => onSelectTab("target"),
    },
    {
      id: "lines" as const,
      num: "2",
      label: "Komposisi & Harga",
      hint: hasLines ? `${lineCount} bahan aktif terhitung` : "Tambah min. 1 bahan / kemasan",
      done: hasLines,
      active: activeTab === "lines",
      badge: String(lineCount),
      Icon: Layers,
      clickable: true,
      onClick: () => onSelectTab("lines"),
    },
    {
      id: "overhead" as const,
      num: "3",
      label: "Overhead & Fee Kanal",
      hint: hasPrice ? "Harga jual & beban teratur" : "Cek beban % & fee payment",
      done: hasLines && hasPrice,
      active: activeTab === "overhead",
      badge: null as string | null,
      Icon: SlidersHorizontal,
      clickable: true,
      onClick: () => onSelectTab("overhead"),
    },
    {
      id: "ready" as const,
      num: "4",
      label: isLaunched ? "Sudah Dirilis" : "Siap Rilis",
      hint: isLaunched
        ? "Tersedia di katalog aktif"
        : readyDone
          ? "Klik untuk luncurkan ke katalog"
          : "Lengkapi langkah 1–3 & margin sehat",
      done: readyDone,
      active: false,
      badge: null as string | null,
      Icon: Sparkles,
      clickable: Boolean(canPromote && onOpenPromote),
      onClick: () => onOpenPromote?.(),
    },
  ];

  return (
    <nav
      aria-label="Navigasi Tahapan Product Studio"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
    >
      {steps.map((step) => {
        const { Icon } = step;
        return (
          <button
            key={step.id}
            type="button"
            disabled={!step.clickable}
            aria-current={step.active ? "step" : undefined}
            onClick={step.onClick}
            className={`group relative flex items-center gap-2.5 overflow-hidden rounded-2xl border px-3.5 py-2.5 text-left transition ${
              step.active
                ? "border-[var(--primary)] bg-[var(--primary)]/12 shadow-sm ring-1 ring-[var(--primary)]/30"
                : step.done
                  ? "border-[var(--success)]/40 bg-[var(--success-bg)]/30 hover:border-[var(--success)]/70"
                  : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/45 hover:bg-[var(--surface-elevated)]/60"
            } ${step.clickable ? "cursor-pointer" : "cursor-default opacity-80"}`}
          >
            {step.active ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--primary)]"
              />
            ) : null}

            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                step.active
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                  : step.done
                    ? "bg-[var(--success)]/15 text-[var(--success-fg)]"
                    : "bg-[var(--surface-elevated)] text-[var(--text-muted)] group-hover:text-[var(--primary)]"
              }`}
            >
              {step.done && !step.active ? (
                <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <Icon className="h-4 w-4" aria-hidden="true" />
              )}
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-1.5">
                <span className={`truncate text-xs font-bold ${step.active ? "text-[var(--primary)]" : "text-[var(--text)]"}`}>
                  {step.num}. {step.label}
                </span>
                {step.badge !== null ? (
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      step.active
                        ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    {step.badge}
                  </span>
                ) : null}
              </span>
              <span className="block truncate text-[10.5px] text-[var(--text-muted)]">
                {step.hint}
              </span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
