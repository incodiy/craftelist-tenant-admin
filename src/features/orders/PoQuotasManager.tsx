"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ContextualGuideBanner,
  CraftDateInput,
  CraftSelect,
  DetailDrawer,
  EmptyState,
  ErrorState,
  RowActions,
  StatCard,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { tenantRequest } from "@/lib/api-client";
import { addDaysToIsoDate, getLocalTodayIso } from "@/lib/date-utils";
import { listPoQuotas, upsertPoQuota, type PoQuota } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getOrderRoleFlags } from "./orderColumns";

interface OutletOption {
  id: string;
  name: string;
}

type PoQuotaRow = PoQuota & { outlet_name: string } & Record<string, unknown>;
type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function PoQuotasManager() {
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { isOwnerOrAdmin } = getOrderRoleFlags(activeRole);

  const { activeOutletId, outletIdParam } = useActiveOutlet();
  const [modalOpen, setModalOpen] = useState(false);
  const [outletId, setOutletId] = useState("");
  const [targetDate, setTargetDate] = useState(() => addDaysToIsoDate(getLocalTodayIso(), 1));
  const [limit, setLimit] = useState("40");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);

  const quotasQuery = useQuery({
    queryKey: ["po-quotas", tenantId, activeOutletId ?? "all"],
    queryFn: () => listPoQuotas(auth, { outletId: outletIdParam, perPage: 100 }),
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

  const totalCapacity = rows.reduce((sum, r) => sum + Number(r.quota_limit ?? 0), 0);
  const totalAvailable = rows.reduce((sum, r) => sum + Number(r.quota_available ?? 0), 0);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || !resolvedOutletId) return;
    setBusy(true);
    setFeedback(null);
    try {
      await upsertPoQuota(auth, {
        outlet_id: resolvedOutletId,
        target_date: targetDate,
        quota_limit: Number(limit),
      });
      setModalOpen(false);
      setFeedback({ kind: "success", text: `Kuota PO tanggal ${targetDate} berhasil disimpan.` });
      await queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan kuota PO." });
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

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">Kuota Harian Pre-Order (Berbobot)</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Atur kapasitas unit atau loyang harian per outlet untuk mencegah kelebihan pemesanan PO.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/orders"
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]"
          >
            ← Kembali ke Pesanan
          </Link>
          {isOwnerOrAdmin ? (
            <ActionButton
              type="button"
              onClick={() => {
                setOutletId(activeOutletId ?? outlets[0]?.id ?? "");
                setTargetDate(addDaysToIsoDate(getLocalTodayIso(), 1));
                setLimit("40");
                setModalOpen(true);
              }}
              className="min-h-10"
            >
              + Atur Kuota PO
            </ActionButton>
          ) : null}
        </div>
      </header>

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Total Jadwal Kuota" value={rows.length} tone="neutral" loading={quotasQuery.isLoading} />
              <StatCard label="Total Kapasitas" value={totalCapacity} subtitle="Slot harian tercatat" tone="info" loading={quotasQuery.isLoading} />
              <StatCard
                label="Sisa Slot Tersedia"
                value={totalAvailable}
                tone={totalAvailable > 0 ? "success" : "warning"}
                loading={quotasQuery.isLoading}
              />
            </div>

            <ContextualGuideBanner
              compact
              storageKey="po-quotas-guide"
              defaultOpen
              title="Panduan Kuota PO Harian"
              summary="Setiap produk memiliki bobot kuota. Ketika slot tanggal tertentu penuh, POS & storefront otomatis menahan pemesanan baru."
              items={[
                { term: "Dipesan Sementara", description: "Slot yang sedang direservasi oleh pesanan menunggu pembayaran." },
                { term: "Terkonfirmasi", description: "Slot permanen dari pesanan PO yang sudah disetujui/DP." },
              ]}
            />
          </>
        }
      >
        {quotasQuery.isError ? (
          <ErrorState
            message={quotasQuery.error instanceof Error ? quotasQuery.error.message : "Gagal memuat kuota harian PO."}
            onRetry={() => void queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] })}
          />
        ) : null}

        {feedback ? (
          <div
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.kind === "error"
                ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]"
                : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        <CraftTable<PoQuotaRow>
          tableId="tenant-po-quotas"
          tier="enterprise"
          language="id"
          data={rows}
          isLoading={quotasQuery.isLoading}
          searchPlaceholder="Cari tanggal atau nama outlet..."
          emptyMessage="Belum ada kuota khusus. Klik + Atur Kuota PO untuk menambahkan batas harian."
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
                  <RowActions
                    onEdit={() => {
                      setOutletId(row.outlet_id);
                      setTargetDate(row.target_date);
                      setLimit(String(row.quota_limit));
                      setModalOpen(true);
                    }}
                    editLabel={`Edit kuota ${row.target_date}`}
                  />
                )
              : undefined
          }
        />
      </SplitSidebarLayout>

      <DetailDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        variant="modal"
        maxWidthClass="max-w-md"
        title="Atur Kuota Harian PO"
        subtitle="Simpan atau perbarui kapasitas maksimum pemesanan PO per tanggal."
      >
        <form onSubmit={handleSubmit} className="space-y-3">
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
              Tanggal Target *
            </label>
            <CraftDateInput
              id="po-quota-date"
              ariaLabel="Tanggal Target"
              value={targetDate}
              allowClear={false}
              required
              onChange={setTargetDate}
            />
          </div>
          <label htmlFor="po-quota-limit" className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text)]">Batas Kuota (Unit) *</span>
            <input
              id="po-quota-limit"
              type="number"
              min="0"
              required
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums"
            />
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </ActionButton>
            <ActionButton type="submit" disabled={busy || !resolvedOutletId}>
              {busy ? "Menyimpan..." : "Simpan Kuota"}
            </ActionButton>
          </div>
        </form>
      </DetailDrawer>
    </div>
  );
}
