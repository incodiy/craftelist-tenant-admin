"use client";

import { CheckCircle2 } from "@craftelist/ui/primitives";

interface StudioStep {
  id: "target" | "lines" | "overhead" | "ready";
  label: string;
  hint: string;
  done: boolean;
}

interface StudioStepperBarProps {
  hasIdentity: boolean;
  hasLines: boolean;
  hasPrice: boolean;
  isHealthyMargin: boolean;
  isLaunched: boolean;
  activeTab: string;
  onSelectTab: (tab: "target" | "lines" | "overhead") => void;
}

/**
 * Interactive 4-step Product Studio progress bar showing live completion status
 * from form state and server simulation results.
 */
export function StudioStepperBar({
  hasIdentity,
  hasLines,
  hasPrice,
  isHealthyMargin,
  isLaunched,
  activeTab,
  onSelectTab,
}: StudioStepperBarProps) {
  const steps: StudioStep[] = [
    {
      id: "target",
      label: "1. Identitas & Kode",
      hint: hasIdentity ? "Nama, kategori & satuan lengkap" : "Lengkapi nama, kategori, satuan",
      done: hasIdentity,
    },
    {
      id: "lines",
      label: "2. Komposisi Bahan",
      hint: hasLines ? "Bahan aktif terhitung live" : "Tambahkan min. 1 bahan",
      done: hasLines,
    },
    {
      id: "overhead",
      label: "3. Harga & Overhead",
      hint: hasPrice ? "Target harga jual terisi" : "Isi harga jual & cek beban %",
      done: hasLines && hasPrice,
    },
    {
      id: "ready",
      label: "4. Siap Rilis",
      hint: isLaunched
        ? "Sudah dirilis ke katalog"
        : hasIdentity && hasLines && hasPrice && isHealthyMargin
          ? "Margin sehat — siap rilis"
          : "Tinjau profit & luncurkan",
      done: isLaunched || (hasIdentity && hasLines && hasPrice && isHealthyMargin),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Tahapan Product Studio">
      {steps.map((step) => {
        const clickable = step.id !== "ready";
        const isCurrent = activeTab === step.id;
        return (
          <button
            key={step.id}
            type="button"
            disabled={!clickable}
            onClick={() => {
              if (step.id !== "ready") onSelectTab(step.id);
            }}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-left transition ${
              isCurrent
                ? "border-[var(--primary)]/60 bg-[var(--primary)]/10"
                : step.done
                  ? "border-[var(--success)]/40 bg-[var(--success-bg)]/35 hover:border-[var(--success)]/70"
                  : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/40"
            } ${clickable ? "cursor-pointer" : "cursor-default"}`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                step.done
                  ? "bg-[var(--success)] text-white"
                  : isCurrent
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"
              }`}
            >
              {step.done ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : step.label[0]}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[11px] font-bold text-[var(--text)]">{step.label}</span>
              <span className="block truncate text-[10px] text-[var(--text-muted)]">{step.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
