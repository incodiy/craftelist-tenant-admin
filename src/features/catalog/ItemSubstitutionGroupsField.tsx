"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CraftSelect,
  InfoTooltip,
  Plus,
  StatusBadge,
  Trash2,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { SubstitutionGroupQuickCreateModal } from "@/components/SubstitutionGroupQuickCreateModal";
import {
  formatUnitCostRp,
  SUBSTITUTION_TIER_META,
  SUBSTITUTION_TIER_OPTIONS,
  type SubstitutionTier,
} from "@/lib/number-format";
import type { SubstitutionGroupDto } from "@/lib/product-studio-api";
import { sanitizeDecimalInput, zeroSelectInputProps } from "@/features/plans/plan-helpers";

export interface ItemSubGroupMembershipRow {
  clientKey?: string;
  substitution_group_id: string;
  substitution_ratio: string;
  quality_tier: SubstitutionTier;
  is_default: boolean;
  compatibility_note: string;
}

function makeClientKey(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `sg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface ItemSubstitutionGroupsFieldProps {
  auth: TenantAuthOptions;
  currentItemId?: string;
  groups: SubstitutionGroupDto[];
  rows: ItemSubGroupMembershipRow[];
  onChangeRows: (next: ItemSubGroupMembershipRow[]) => void;
}

export function ItemSubstitutionGroupsField({
  auth,
  currentItemId,
  groups,
  rows,
  onChangeRows,
}: ItemSubstitutionGroupsFieldProps) {
  const [quickOpen, setQuickOpen] = useState(false);

  const usedIds = new Set(rows.map((r) => r.substitution_group_id).filter(Boolean));

  const addRow = (sgId = "") => {
    onChangeRows([
      ...rows,
      {
        clientKey: makeClientKey(),
        substitution_group_id: sgId,
        substitution_ratio: "1",
        quality_tier: "STANDARD",
        is_default: rows.length === 0,
        compatibility_note: "",
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<ItemSubGroupMembershipRow>) => {
    onChangeRows(
      rows.map((r, i) => {
        if (patch.is_default === true) {
          return i === idx ? { ...r, ...patch, is_default: true } : { ...r, is_default: false };
        }
        return i === idx ? { ...r, ...patch } : r;
      }),
    );
  };

  const removeRow = (idx: number) => {
    const next = rows.filter((_, i) => i !== idx);
    if (next.length > 0 && !next.some((r) => r.is_default)) {
      next[0] = { ...next[0], is_default: true };
    }
    onChangeRows(next);
  };

  return (
    <div className="space-y-2.5 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <span className="text-xs font-semibold text-[var(--text)]">
            Grup Substitusi / Bahan Pengganti (opsional, bisa lebih dari 1)
          </span>
          <InfoTooltip
            title="Multi-Grup Substitusi (M:N)"
            content="Satu bahan bisa ikut beberapa kelompok pengganti sesuai konteks resep (mis. Butter Anchor di Lemak Roti vs Margarin, dan di Lemak Cair Cake vs Minyak Goreng rasio 0.8)."
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-2.5 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Buat Grup Baru
          </button>
          <button
            type="button"
            onClick={() => addRow("")}
            className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Tambah Keanggotaan
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/20 px-3 py-2.5 text-xs text-[var(--text-muted)]">
          Belum terhubung ke grup substitusi. Klik <strong>+ Tambah Keanggotaan</strong> agar sistem otomatis menampilkan merek pengganti &amp; perbandingannya di Product Studio.
        </p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row, idx) => {
            const sg = groups.find((g) => g.id === row.substitution_group_id);
            const otherMembers = (sg?.members_preview ?? []).filter(
              (m) => m.inventory_item_id !== currentItemId,
            );
            const selectOpts = groups
              .filter((g) => g.id === row.substitution_group_id || !usedIds.has(g.id))
              .map((g) => ({ value: g.id, label: g.name }));

            return (
              <div
                key={row.clientKey ?? `row-${idx}`}
                className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/25 p-3"
              >
                <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_130px_96px_auto]">
                  <CraftSelect
                    label="Kelompok Substitusi"
                    value={row.substitution_group_id}
                    onChange={(v) => updateRow(idx, { substitution_group_id: v })}
                    placeholder="Pilih grup..."
                    options={selectOpts}
                  />
                  <CraftSelect
                    label="Tier Kualitas"
                    value={row.quality_tier}
                    onChange={(v) => updateRow(idx, { quality_tier: v as SubstitutionTier })}
                    options={SUBSTITUTION_TIER_OPTIONS}
                  />
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[var(--text)]">
                      Rasio
                    </label>
                    <input
                      inputMode="decimal"
                      value={row.substitution_ratio}
                      {...zeroSelectInputProps}
                      onChange={(e) =>
                        updateRow(idx, {
                          substitution_ratio: sanitizeDecimalInput(e.target.value),
                        })
                      }
                      placeholder="1"
                      className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <label className="flex min-h-10 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium">
                      <input
                        type="radio"
                        name="default-sub-group"
                        checked={row.is_default}
                        onChange={() => updateRow(idx, { is_default: true })}
                        className="accent-[var(--primary)]"
                      />
                      Default
                    </label>
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      aria-label="Hapus keanggotaan grup"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <input
                  value={row.compatibility_note}
                  onChange={(e) => updateRow(idx, { compatibility_note: e.target.value })}
                  placeholder="Catatan kecocokan opsional (mis. 80 gr minyak ≈ 100 gr butter untuk cake)"
                  className="min-h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] text-[var(--text)]"
                />

                {sg ? (
                  otherMembers.length === 0 ? (
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--warning-fg)]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Grup <strong>{sg.name}</strong> belum memiliki bahan alternatif lain — tambahkan item pembanding kedua agar simulasi aktif.
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[var(--text-muted)]">Alternatif lain:</span>
                      {otherMembers.map((m) => (
                        <span
                          key={m.inventory_item_id}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px]"
                        >
                          <span className="font-semibold text-[var(--text)]">{m.name}</span>
                          <StatusBadge
                            label={SUBSTITUTION_TIER_META[m.quality_tier]?.label ?? m.quality_tier}
                            tone={SUBSTITUTION_TIER_META[m.quality_tier]?.tone ?? "neutral"}
                          />
                          <span className="font-mono text-[var(--text-muted)] tabular-nums">
                            {formatUnitCostRp(m.best_quote_unit_cost ?? m.reference_unit_cost)}/{m.base_unit_code}
                          </span>
                        </span>
                      ))}
                    </div>
                  )
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <SubstitutionGroupQuickCreateModal
        open={quickOpen}
        auth={auth}
        onClose={() => setQuickOpen(false)}
        onCreated={(created) => {
          const emptyIdx = rows.findIndex((r) => !r.substitution_group_id);
          if (emptyIdx >= 0) {
            updateRow(emptyIdx, { substitution_group_id: created.id });
          } else {
            addRow(created.id);
          }
        }}
      />
    </div>
  );
}
