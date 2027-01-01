"use client";

import Link from "next/link";
import {
  ActionButton,
  ContextualGuideBanner,
  FeedbackBanner,
  MoneyText,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { InventoryItemDto } from "@/lib/f3-api";
import { estimateIngredientLineCost, type RecipeIngredientRowState } from "./recipe-utils";

interface RecipeSidebarProps {
  mode: "create" | "edit";
  outputItem: InventoryItemDto | null;
  multiplier: string;
  yieldQty: string;
  bakeLossPct: string;
  rows: RecipeIngredientRowState[];
  canViewCosts: boolean;
  canSave: boolean;
  isSaving: boolean;
  productionBatchCount: number;
  changeNote: string;
  onChangeNote: (val: string) => void;
  feedback: { kind: "success" | "error"; text: string } | null;
  onDismissFeedback: () => void;
  onSaveAsNewVersion?: () => void;
  isSavingRevision?: boolean;
}

export function RecipeSidebar({
  mode,
  outputItem,
  multiplier,
  yieldQty,
  bakeLossPct,
  rows,
  canViewCosts,
  canSave,
  isSaving,
  productionBatchCount,
  changeNote,
  onChangeNote,
  feedback,
  onDismissFeedback,
  onSaveAsNewVersion,
  isSavingRevision = false,
}: RecipeSidebarProps) {
  const packCount = rows.filter((r) => r.is_packaging).length;
  const subCount = rows.filter((r) => r.item_type === "SUB_RECIPE").length;
  const zeroQtyCount = rows.filter((r) => Number(r.qty_per_base_recipe || "0") === 0).length;

  const previewBatchCost = rows.reduce((acc, r) => {
    const val = Number(
      estimateIngredientLineCost(
        r.qty_per_base_recipe,
        multiplier,
        r.scales_with_yield,
        r.reference_unit_cost,
      ),
    );
    return acc + (Number.isFinite(val) ? val : 0);
  }, 0);

  return (
    <div className="space-y-4">
      <ContextualGuideBanner
        compact
        storageKey="recipe-form-guide"
        defaultOpen={rows.length === 0}
        title="Panduan Resep & Versi"
        summary="Setiap item output memiliki maksimal 1 resep aktif. Perubahan resep yang sudah memiliki histori batch produksi otomatis membentuk versi baru."
        items={[
          { term: "Ikut Skala vs Kemasan", description: "Bahan adonan biasanya ikut Skala Resep (x), sedangkan box/stiker cukup dicentang Kemasan." },
          { term: "Simpan Versi Baru", description: "Buat revisi baru untuk menyimpan histori lama agar dapat di-rollback kapan saja." },
        ]}
      />

      <SurfaceCard className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan Resep</h2>
          {productionBatchCount > 0 ? (
            <StatusBadge label={`${productionBatchCount} batch`} tone="info" />
          ) : null}
        </div>
        <dl className="space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Item Output</dt>
            <dd className="max-w-[180px] truncate text-right font-semibold text-[var(--text)]">
              {outputItem?.name ?? "Belum dipilih"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Skala → Yield</dt>
            <dd className="font-mono font-semibold tabular-nums">
              {multiplier || "1"}x → {yieldQty || "1"} {outputItem?.base_unit_code ?? ""}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Susut Panggang</dt>
            <dd className="font-mono font-semibold tabular-nums">{bakeLossPct || "0"}%</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[var(--text-muted)]">Komponen</dt>
            <dd className="font-mono font-semibold tabular-nums">
              {rows.length} ({packCount} kemasan, {subCount} sub)
            </dd>
          </div>
          {zeroQtyCount > 0 ? (
            <div className="flex justify-between gap-2 text-[var(--warning-fg)]">
              <dt>Takaran 0 (opsional)</dt>
              <dd className="font-mono font-bold tabular-nums">{zeroQtyCount} baris</dd>
            </div>
          ) : null}
          {canViewCosts ? (
            <div className="border-t border-[var(--border)] pt-2">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Pratinjau Bahan</dt>
                <dd className="font-bold text-[var(--text)]">
                  <MoneyText value={String(Math.round(previewBatchCost))} />
                </dd>
              </div>
              <p className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                Estimasi cepat tanpa ekspansi sub-resep. Angka resmi dihitung server di Kalkulator HPP.
              </p>
            </div>
          ) : (
            <div className="border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-muted)]">
              Nominal biaya disembunyikan oleh kebijakan RBAC (izin lihat biaya belum aktif).
            </div>
          )}
        </dl>

        {canSave ? (
          <label className="block space-y-1 border-t border-[var(--border)] pt-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
            <span>Catatan Perubahan (opsional)</span>
            <textarea
              rows={2}
              maxLength={500}
              value={changeNote}
              onChange={(e) => onChangeNote(e.target.value)}
              placeholder="Mis. Naikkan gramasi cokelat 10gr karena pergantian supplier"
              className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-normal text-[var(--text)]"
            />
          </label>
        ) : null}

        <FeedbackBanner feedback={feedback} onDismiss={onDismissFeedback} />

        {mode === "edit" && productionBatchCount > 0 ? (
          <p className="rounded-xl border border-[var(--info)]/35 bg-[var(--info-bg)]/35 px-3 py-2 text-[11px] text-[var(--info-fg)]">
            Resep ini sudah dipakai oleh {productionBatchCount} batch produksi. Menyimpan perubahan otomatis membuat versi baru agar histori tetap utuh.
          </p>
        ) : null}

        <div className="flex flex-col gap-2 pt-1">
          {canSave ? (
            <>
              <ActionButton type="submit" disabled={isSaving || isSavingRevision} className="w-full justify-center">
                {isSaving
                  ? "Menyimpan..."
                  : mode === "edit"
                    ? productionBatchCount > 0
                      ? "Simpan sebagai Versi Baru"
                      : "Simpan Perubahan"
                    : "Simpan Resep"}
              </ActionButton>
              {mode === "edit" && productionBatchCount === 0 && onSaveAsNewVersion ? (
                <ActionButton
                  type="button"
                  variant="secondary"
                  disabled={isSaving || isSavingRevision}
                  onClick={onSaveAsNewVersion}
                  className="w-full justify-center text-xs"
                >
                  {isSavingRevision ? "Membuat versi..." : "Simpan sebagai Versi Baru"}
                </ActionButton>
              ) : null}
            </>
          ) : (
            <StatusBadge label="Mode Lihat Saja (tanpa izin kelola katalog)" tone="neutral" />
          )}
          <Link
            href="/recipes"
            className="inline-flex min-h-9 w-full items-center justify-center rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
          >
            Kembali ke Daftar
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
