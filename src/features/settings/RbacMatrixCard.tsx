"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ErrorState,
  FeedbackBanner,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getRbacMatrix, updateRbacMatrix } from "@/lib/promotions-api";
import { getRoleMeta } from "./staff-config";

export function RbacMatrixCard({
  auth,
  tenantId,
  isOwner,
}: {
  auth: TenantAuthOptions;
  tenantId: string | null;
  isOwner: boolean;
}) {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const matrixQuery = useQuery({
    queryKey: ["rbac-matrix", tenantId],
    queryFn: () => getRbacMatrix(auth),
    enabled: Boolean(isOwner && tenantId && auth.token),
  });

  const saveMut = useMutation({
    mutationFn: (item: { permission_key: string; role: string; is_allowed: boolean }) =>
      updateRbacMatrix(auth, { updates: [item] }),
    onSuccess: () => {
      setFeedback({ kind: "success", text: "Konfigurasi hak akses RBAC berhasil disimpan." });
      void qc.invalidateQueries({ queryKey: ["rbac-matrix", tenantId] });
      void qc.invalidateQueries({ queryKey: ["rbac-me", tenantId] });
    },
    onError: (e) =>
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan izin RBAC." }),
  });

  if (!isOwner) return null;

  return (
    <SurfaceCard className="space-y-3 p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Matriks Hak Akses Dinamis (RBAC)</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Atur izin peran secara real-time dari database (berlaku langsung untuk modul Promo, Voucher, Katalog, Inventori, serta Produksi Batch &amp; Shortage Board).
          </p>
        </div>
        <StatusBadge label="Eksklusif OWNER" tone="success" />
      </div>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {matrixQuery.isLoading ? (
        <SkeletonBlock className="h-32 rounded-xl" />
      ) : matrixQuery.isError ? (
        <ErrorState message={matrixQuery.error.message} onRetry={() => void matrixQuery.refetch()} />
      ) : (
        <div className="space-y-3">
          {(matrixQuery.data?.data?.permissions ?? []).map((perm) => (
            <div key={perm.permission_key} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
              <div>
                <p className="font-bold text-[var(--text)]">{perm.label}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{perm.description}</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {perm.role_states.map((rs) => {
                  const meta = getRoleMeta(rs.role);
                  return (
                    <label
                      key={rs.role}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 ${
                        rs.is_locked
                          ? "border-[var(--border)] bg-[var(--surface)]/50 opacity-75"
                          : "cursor-pointer border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]"
                      }`}
                    >
                      <span className="truncate font-semibold text-[var(--text)]">{meta.label}</span>
                      <input
                        type="checkbox"
                        checked={rs.is_allowed}
                        disabled={rs.is_locked || saveMut.isPending}
                        onChange={(e) =>
                          saveMut.mutate({
                            permission_key: perm.permission_key,
                            role: rs.role,
                            is_allowed: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[var(--primary)]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </SurfaceCard>
  );
}
