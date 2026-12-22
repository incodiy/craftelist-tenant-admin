"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { listPoQuotas, upsertPoQuota, type PoQuota } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";

interface OutletOption {
  id: string;
  name: string;
}

export function PoQuotasManager() {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const [quotas, setQuotas] = useState<PoQuota[]>([]);
  const [outlets, setOutlets] = useState<OutletOption[]>([]);
  const [outletId, setOutletId] = useState("");
  const [targetDate, setTargetDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [limit, setLimit] = useState("40");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token || !tenantId) return;
    setLoading(true);
    setError(null);
    try {
      const auth = { token, tenantId };
      const [qRes, oRes] = await Promise.all([
        listPoQuotas(auth),
        tenantRequest<OutletOption[]>("/outlets", { method: "GET" }, auth),
      ]);
      setQuotas(qRes.data ?? []);
      const list = oRes.data ?? [];
      setOutlets(list);
      if (!outletId && list.length > 0) setOutletId(list[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat kuota harian PO.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId, outletId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token || !tenantId || !outletId) return;
    setBusy(true);
    setError(null);
    try {
      await upsertPoQuota(
        { token, tenantId },
        { outlet_id: outletId, target_date: targetDate, quota_limit: Number(limit) },
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kuota PO.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Kuota Harian Pre-Order (Berbobot)</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Atur kapasitas unit/loyang harian per outlet untuk mencegah *overbooking* PO (`SP-11`).
        </p>
      </header>

      {error ? <ErrorState message={error} onRetry={() => void loadData()} /> : null}

      <SurfaceCard>
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-4">
          <select
            value={outletId}
            onChange={(e) => setOutletId(e.target.value)}
            required
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            required
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            required
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums"
          />
          <ActionButton type="submit" disabled={busy || !outletId}>
            {busy ? "Menyimpan..." : "Simpan Kuota"}
          </ActionButton>
        </form>
      </SurfaceCard>

      {loading ? (
        <SkeletonBlock className="h-48 w-full" />
      ) : quotas.length === 0 ? (
        <EmptyState
          title="Belum ada kuota khusus"
          description="Tambahkan tanggal target di atas untuk mengatur batas kuota PO harian."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quotas.map((r) => (
            <SurfaceCard key={r.id} className="space-y-2 text-xs">
              <div className="font-mono text-sm font-bold">{r.target_date}</div>
              <div className="grid grid-cols-2 gap-1 font-mono tabular-nums">
                <span className="text-[var(--text-muted)]">Batas Kuota</span>
                <span className="text-right">{r.quota_limit}</span>
                <span className="text-[var(--text-muted)]">Reserved (TTL)</span>
                <span className="text-right">{r.quota_reserved}</span>
                <span className="text-[var(--text-muted)]">Confirmed</span>
                <span className="text-right">{r.quota_confirmed}</span>
                <span className="font-semibold text-[var(--primary)]">Sisa Tersedia</span>
                <span className="text-right font-bold text-[var(--primary)]">
                  {r.quota_available}
                </span>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
}
