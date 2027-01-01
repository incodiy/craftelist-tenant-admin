"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActionButton, ErrorState, SkeletonBlock, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { getProductModifierGroups, setProductModifierGroups } from "@/lib/catalog-api";
import { listModifierGroups } from "@/lib/f3-api";
import { SELECTION_MODE_LABELS } from "./catalog-utils";

export function ProductModifierLinksCard({
  auth,
  productId,
  disabled = false,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  productId: string;
  disabled?: boolean;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [synced, setSynced] = useState(false);

  const groupsQ = useQuery({
    queryKey: ["tenant", "modifier-groups", auth.tenantId],
    queryFn: () => listModifierGroups(auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const linksQ = useQuery({
    queryKey: ["tenant", "product-modifier-links", auth.tenantId, productId],
    queryFn: () => getProductModifierGroups(auth, productId),
    enabled: Boolean(auth.token && auth.tenantId && productId),
  });

  useEffect(() => {
    if (linksQ.data?.data && !synced) {
      setSelectedIds(linksQ.data.data.modifier_group_ids);
      setSynced(true);
    }
  }, [linksQ.data, synced]);

  const saveMut = useMutation({
    mutationFn: () => setProductModifierGroups(auth, productId, selectedIds),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "product-modifier-links", auth.tenantId, productId] });
      onFeedback({ kind: "success", text: "Tautan grup modifier tersimpan & langsung sinkron ke storefront." });
    },
    onError: (err) => onFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan tautan modifier." }),
  });

  const toggle = (gid: string) => {
    setSelectedIds((prev) => (prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid]));
  };

  return (
    <SurfaceCard className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">3. Tautan Grup Modifier Storefront</h2>
          <p className="text-[11px] text-[var(--text-muted)]">Pilih grup topping/add-on yang tersedia saat pelanggan memesan produk ini.</p>
        </div>
        <ActionButton type="button" variant="secondary" disabled={disabled || saveMut.isPending} onClick={() => saveMut.mutate()}>
          {saveMut.isPending ? "Menyimpan..." : "Simpan Tautan"}
        </ActionButton>
      </div>

      {groupsQ.isError ? <ErrorState message={groupsQ.error.message} onRetry={() => void groupsQ.refetch()} /> : null}
      {linksQ.isError ? <ErrorState message={linksQ.error.message} onRetry={() => void linksQ.refetch()} /> : null}
      {groupsQ.isLoading || linksQ.isLoading ? <SkeletonBlock className="h-16 w-full" /> : null}

      {!groupsQ.isLoading && (groupsQ.data?.data.length ?? 0) === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">Belum ada grup modifier. Buat terlebih dahulu di tab Modifier.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {(groupsQ.data?.data ?? []).map((g) => {
            const checked = selectedIds.includes(g.id);
            return (
              <label
                key={g.id}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                  checked ? "border-[var(--primary)] bg-[var(--primary)]/10" : "border-[var(--border)] bg-[var(--surface-elevated)]/40"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold text-[var(--text)]">
                  <input type="checkbox" disabled={disabled} checked={checked} onChange={() => toggle(g.id)} className="accent-[var(--primary)]" />
                  {g.name}
                </span>
                <StatusBadge label={SELECTION_MODE_LABELS[g.selection_mode] ?? g.selection_mode} tone="info" />
              </label>
            );
          })}
        </div>
      )}
    </SurfaceCard>
  );
}
