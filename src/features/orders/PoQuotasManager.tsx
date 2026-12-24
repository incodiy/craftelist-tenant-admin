"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  EmptyState,
  ErrorState,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { listPoQuotas, upsertPoQuota, type PoQuota } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getOrderRoleFlags } from "./orderColumns";

interface OutletOption {
  id: string;
  name: string;
}

type PoQuotaRow = PoQuota & { outlet_name: string } & Record<string, unknown>;

export function PoQuotasManager() {
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { isOwnerOrAdmin } = getOrderRoleFlags(activeRole);

  const [outletId, setOutletId] = useState("");
  const [targetDate, setTargetDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [limit, setLimit] = useState("40");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);

  const quotasQuery = useQuery({
    queryKey: ["po-quotas", tenantId],
    queryFn: () => listPoQuotas(auth, { perPage: 100 }),
    enabled,
  });

  const outletsQuery = useQuery({
    queryKey: ["outlets", tenantId],
    queryFn: () => tenantRequest<OutletOption[]>("/outlets?per_page=50", { method: "GET" }, auth),
    enabled,
    staleTime: 5 * 60_000,
  });

  const outlets = outletsQuery.data?.data ?? [];
  const resolvedOutletId = outletId || outlets[0]?.id || "";
  const outletMap = useMemo(() => new Map(outlets.map((o) => [o.id, o.name])), [outlets]);

  const rows: PoQuotaRow[] = useMemo(
    () =>
      (quotasQuery.data?.data ?? []).map((q) => ({
        ...q,
        outlet_name: outletMap.get(q.outlet_id) ?? q.outlet_id.slice(0, 8),
      })),
    [quotasQuery.data, outletMap],
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || !resolvedOutletId) return;
    setBusy(true);
    setError(null);
    try {
      await upsertPoQuota(auth, {
        outlet_id: resolvedOutletId,
        target_date: targetDate,
        quota_limit: Number(limit),
      });
      await queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kuota PO.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengatur batas kuota harian Pre-Order."
        />
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]"
        >
          Masuk ke Craftelist →
        </Link>
      </SurfaceCard>
    );
  }

  const displayError =
    error ??
    (quotasQuery.isError
      ? quotasQuery.error instanceof Error
        ? quotasQuery.error.message
        : "Gagal memuat kuota harian PO."
      : null);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Kuota Harian Pre-Order (Berbobot)</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Atur kapasitas unit atau loyang harian per outlet untuk mencegah kelebihan pemesanan PO.
          </p>
        </div>
        <Link
          href="/orders"
          className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold hover:bg-[var(--surface-elevated)]"
        >
          ← Kembali ke Pesanan
        </Link>
      </header>

      {displayError ? (
        <ErrorState
          message={displayError}
          onRetry={() => void queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] })}
        />
      ) : null}

      {isOwnerOrAdmin ? (
        <SurfaceCard>
          <form onSubmit={handleSubmit} className="grid items-end gap-3 sm:grid-cols-4">
            <CraftSelect
              id="po-quota-outlet"
              label="Outlet"
              value={resolvedOutletId}
              onChange={setOutletId}
              placeholder="Pilih outlet"
              options={outlets.map((o) => ({ value: o.id, label: o.name }))}
            />
            <div className="space-y-1.5">
              <label htmlFor="po-quota-date" className="block text-xs font-semibold text-[var(--text)]">
                Tanggal Target
              </label>
              <input
                id="po-quota-date"
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="po-quota-limit" className="block text-xs font-semibold text-[var(--text)]">
                Batas Kuota (Unit)
              </label>
              <input
                id="po-quota-limit"
                type="number"
                min="0"
                required
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
            <ActionButton type="submit" disabled={busy || !resolvedOutletId}>
              {busy ? "Menyimpan..." : "Simpan Kuota"}
            </ActionButton>
          </form>
        </SurfaceCard>
      ) : null}

      <CraftTable<PoQuotaRow>
        tableId="tenant-po-quotas"
        tier="enterprise"
        language="id"
        data={rows}
        isLoading={quotasQuery.isLoading}
        searchPlaceholder="Cari tanggal atau nama outlet..."
        emptyMessage="Belum ada kuota khusus. Tambahkan tanggal target di atas untuk mengatur batas kuota PO."
        onRefresh={() => void queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] })}
        defaultSort={{ key: "target_date", direction: "asc" }}
        columns={[
          { key: "target_date", label_id: "Tanggal", label_en: "Target Date", sortable: true },
          { key: "outlet_name", label_id: "Outlet", label_en: "Outlet", sortable: true },
          { key: "quota_limit", label_id: "Batas", label_en: "Limit", sortable: true, align: "right" as const },
          { key: "quota_reserved", label_id: "Dipesan Sementara", label_en: "Reserved", sortable: true, align: "right" as const },
          { key: "quota_confirmed", label_id: "Terkonfirmasi", label_en: "Confirmed", sortable: true, align: "right" as const },
          {
            key: "quota_available",
            label_id: "Sisa Tersedia",
            label_en: "Available",
            sortable: true,
            align: "right" as const,
            render: (val: unknown) => (
              <span className="font-mono font-bold text-[var(--primary)] tabular-nums">
                {String(val ?? 0)}
              </span>
            ),
          },
        ]}
        actions={
          isOwnerOrAdmin
            ? (row) => (
                <button
                  type="button"
                  onClick={() => {
                    setOutletId(row.outlet_id);
                    setTargetDate(row.target_date);
                    setLimit(String(row.quota_limit));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--text)] transition hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]"
                >
                  Edit
                </button>
              )
            : undefined
        }
      />
    </div>
  );
}
