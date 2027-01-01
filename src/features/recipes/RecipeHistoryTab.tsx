"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActionButton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  activateRecipeVersion,
  getRecipeHistory,
  type RecipeVersionNodeDto,
} from "@/lib/recipes-api";
import { formatRecipeActionLabel } from "./recipe-utils";

interface RecipeHistoryTabProps {
  auth: TenantAuthOptions;
  recipeId: string;
  canManage: boolean;
  onActivated?: (newRecipeId: string) => void;
}

function formatDateTimeId(raw: string): string {
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(dt);
}

/**
 * Shared immutable recipe version chain & `security_audit_logs` viewer with
 * 1-click Rollback / Activate (reused by `RecipeDetailDrawer` and `RecipeFormPage`).
 */
export function RecipeHistoryTab({
  auth,
  recipeId,
  canManage,
  onActivated,
}: RecipeHistoryTabProps) {
  const qc = useQueryClient();
  const [confirmTarget, setConfirmTarget] = useState<RecipeVersionNodeDto | null>(null);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const histQuery = useQuery({
    queryKey: ["tenant", "recipes", "history", auth.tenantId, recipeId],
    queryFn: () => getRecipeHistory(auth, recipeId),
    enabled: Boolean(auth.token && auth.tenantId && recipeId),
  });

  const activateMut = useMutation({
    mutationFn: (id: string) => activateRecipeVersion(auth, id, reason),
    onSuccess: (res) => {
      setConfirmTarget(null);
      setReason("");
      setFeedback({
        kind: "success",
        text: `Versi ${res.data.version} berhasil diaktifkan. Versi sebelumnya otomatis diarsipkan.`,
      });
      void qc.invalidateQueries({ queryKey: ["tenant", "recipes"] });
      onActivated?.(res.data.id);
    },
    onError: (err) => {
      setConfirmTarget(null);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengaktifkan versi resep.",
      });
    },
  });

  if (histQuery.isLoading) {
    return (
      <div className="space-y-2.5">
        <SkeletonBlock className="h-20 w-full" />
        <SkeletonBlock className="h-20 w-full" />
      </div>
    );
  }
  if (histQuery.isError) {
    return <ErrorState message={histQuery.error.message} onRetry={() => void histQuery.refetch()} />;
  }

  const versions = histQuery.data?.data.versions ?? [];
  const events = histQuery.data?.data.audit_events ?? [];

  return (
    <div className="space-y-4">
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Rantai Versi Resep ({versions.length})
          </h3>
          <span className="text-[11px] text-[var(--text-muted)]">
            Maks. 1 versi aktif per item output
          </span>
        </div>
        {versions.length === 0 ? (
          <EmptyState title="Belum ada riwayat versi" description="Simpan revisi untuk membangun jejak versi resep." />
        ) : (
          <div className="space-y-2">
            {versions.map((v) => (
              <div
                key={v.id}
                className={`rounded-xl border p-3 transition ${
                  v.is_active
                    ? "border-[var(--primary)]/50 bg-[var(--primary)]/5"
                    : "border-[var(--border)] bg-[var(--surface-elevated)]/30"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-[var(--text)]">v{v.version}</span>
                      <span className="text-xs font-semibold text-[var(--text)]">{v.name}</span>
                      <StatusBadge
                        label={v.is_active ? "Aktif" : "Arsip"}
                        tone={v.is_active ? "success" : "neutral"}
                        dot={v.is_active}
                      />
                      {v.production_batch_count > 0 ? (
                        <StatusBadge
                          label={`${v.production_batch_count} batch produksi`}
                          tone="info"
                        />
                      ) : null}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {v.ingredient_count} bahan · Yield{" "}
                      <span className="font-mono tabular-nums">{v.expected_yield_qty}</span> · Susut{" "}
                      <span className="font-mono tabular-nums">{v.bake_loss_pct}%</span>
                      {v.created_by_email ? ` · oleh ${v.created_by_email}` : ""} ·{" "}
                      {formatDateTimeId(v.created_at)}
                    </p>
                    {v.change_note ? (
                      <p className="mt-1 text-xs text-[var(--text)]">Catatan: {v.change_note}</p>
                    ) : null}
                  </div>
                  {canManage && !v.is_active ? (
                    <ActionButton
                      type="button"
                      variant="secondary"
                      disabled={activateMut.isPending}
                      onClick={() => setConfirmTarget(v)}
                      className="min-h-8 px-3 text-[11px]"
                    >
                      Aktifkan / Rollback
                    </ActionButton>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2 border-t border-[var(--border)] pt-3">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
          Log Audit Perubahan ({events.length})
        </h3>
        {events.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Belum ada catatan audit tercatat untuk resep ini.</p>
        ) : (
          <div className="space-y-1.5">
            {events.map((ev) => {
              const meta = (ev.metadata_json ?? {}) as Record<string, unknown>;
              const note = typeof meta.change_note === "string" ? meta.change_note : typeof meta.reason === "string" ? meta.reason : "";
              return (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)]/70 bg-[var(--surface)] px-3 py-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--text)]">
                      {formatRecipeActionLabel(ev.action)}
                    </span>
                    {ev.actor_email ? (
                      <span className="text-[var(--text-muted)]"> · {ev.actor_email}</span>
                    ) : null}
                    {note ? <p className="mt-0.5 text-[var(--text-muted)]">{note}</p> : null}
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                    {formatDateTimeId(ev.occurred_at)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={`Aktifkan Versi ${confirmTarget?.version ?? ""}?`}
        description="Versi aktif saat ini akan diarsipkan secara otomatis tanpa dihapus. Batch produksi baru akan memakai versi yang Anda pilih."
        confirmLabel="Aktifkan Versi"
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => confirmTarget && activateMut.mutate(confirmTarget.id)}
      />
    </div>
  );
}
