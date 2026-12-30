"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton, ContextualGuideBanner, CraftDateInput, CraftSelect, DetailDrawer,
  EmptyState, ErrorState, FeedbackBanner, RowActions, StatCard, StatusBadge, SurfaceCard,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { SalesSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { addDaysToIsoDate } from "@/lib/date-utils";
import { bulkUpsertPoQuotas, listPoQuotas, updatePoQuota, upsertPoQuota, type PoQuota } from "@/lib/f5-api";
import { getPosTenantProfile, listPosOutlets } from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getTodayIsoInTimezone } from "@/features/pos/pos-utils";
import { getOrderRoleFlags } from "./orderColumns";
import { PoQuotaBulkModal } from "./PoQuotaBulkModal";

type PoQuotaRow = PoQuota & { outlet_name: string } & Record<string, unknown>;

export function PoQuotasManager() {
  const queryClient = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { isOwnerOrAdmin } = getOrderRoleFlags(activeRole);
  const { activeOutletId, outletIdParam } = useActiveOutlet();

  const [modalOpen, setModalOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [outletId, setOutletId] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [limit, setLimit] = useState("40");
  const [isClosed, setIsClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);

  const profileQuery = useQuery({ queryKey: ["tenant-profile", tenantId], queryFn: () => getPosTenantProfile(auth), enabled, staleTime: 5 * 60_000 });
  const tenantTz = profileQuery.data?.data?.timezone || "Asia/Jakarta";
  const todayIso = useMemo(() => getTodayIsoInTimezone(tenantTz), [tenantTz]);

  const quotasQuery = useQuery({
    queryKey: ["po-quotas", tenantId, activeOutletId ?? "all", showPast ? "all" : todayIso],
    queryFn: () => listPoQuotas(auth, { outletId: outletIdParam, dateFrom: showPast ? undefined : todayIso, perPage: 100 }),
    enabled,
  });

  const outletsQuery = useQuery({ queryKey: ["pos-outlets", tenantId], queryFn: () => listPosOutlets(auth), enabled, staleTime: 5 * 60_000 });

  const outlets = outletsQuery.data?.data ?? [];
  const resolvedOutletId = outletId || activeOutletId || outlets[0]?.id || "";
  const outletMap = useMemo(() => new Map(outlets.map((o) => [o.id, o.name])), [outlets]);
  const rows: PoQuotaRow[] = useMemo(() => (quotasQuery.data?.data ?? []).map((q) => ({ ...q, outlet_name: outletMap.get(q.outlet_id) ?? q.outlet_id.slice(0, 8) })), [quotasQuery.data, outletMap]);

  const totalCapacity = rows.filter((r) => !r.is_closed).reduce((sum, r) => sum + Number(r.quota_limit ?? 0), 0);
  const totalAvailable = rows.filter((r) => !r.is_closed).reduce((sum, r) => sum + Number(r.quota_available ?? 0), 0);
  const closedDays = rows.filter((r) => r.is_closed).length;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || !resolvedOutletId || !targetDate) return;
    setBusy(true); setFeedback(null);
    try {
      await upsertPoQuota(auth, { outlet_id: resolvedOutletId, target_date: targetDate, quota_limit: Math.max(0, Math.round(Number(limit || 0))), is_closed: isClosed });
      setModalOpen(false);
      setFeedback({ kind: "success", text: `Kuota PO tanggal ${targetDate} berhasil disimpan.` });
      await queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan kuota PO." });
    } finally { setBusy(false); }
  }

  async function handleToggleClosed(row: PoQuotaRow) {
    setBusy(true); setFeedback(null);
    try {
      await updatePoQuota(auth, row.id, { is_closed: !row.is_closed });
      setFeedback({ kind: "success", text: !row.is_closed ? `Tanggal ${row.target_date} ditutup untuk PO baru.` : `Tanggal ${row.target_date} dibuka kembali.` });
      await queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal mengubah status tanggal." });
    } finally { setBusy(false); }
  }

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengatur batas kuota harian Pre-Order." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Kuota Harian Pre-Order (Berbobot)"
        subtitle="Atur kapasitas unit harian, generator massal hingga 90 hari, dan tutup tanggal libur PO."
        backHref="/orders"
        backLabel="Kembali ke Pesanan"
        actions={isOwnerOrAdmin ? (
          <>
            <ActionButton type="button" variant="secondary" onClick={() => setBulkOpen(true)} className="min-h-10">Generate Massal</ActionButton>
            <ActionButton type="button" onClick={() => { setOutletId(activeOutletId ?? outlets[0]?.id ?? ""); setTargetDate(addDaysToIsoDate(todayIso, 1)); setLimit("40"); setIsClosed(false); setModalOpen(true); }} className="min-h-10">+ Atur Kuota PO</ActionButton>
          </>
        ) : null}
      />

      <SalesSubNav />

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Jadwal Kuota" value={rows.length} subtitle={`${closedDays} hari libur`} tone="neutral" loading={quotasQuery.isLoading} />
              <StatCard label="Total Kapasitas" value={totalCapacity} subtitle="Slot hari buka" tone="info" loading={quotasQuery.isLoading} />
              <StatCard label="Sisa Tersedia" value={totalAvailable} tone={totalAvailable > 0 ? "success" : "warning"} loading={quotasQuery.isLoading} />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text)]">
              <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} className="h-4 w-4 rounded accent-[var(--primary)]" />
              Tampilkan riwayat tanggal lampau
            </label>
            <ContextualGuideBanner compact storageKey="po-quotas-guide" defaultOpen title="Panduan Kuota PO Harian"
              summary="Ketika slot penuh atau tanggal ditandai Libur, POS & Storefront otomatis menahan pemesanan PO baru."
              items={[
                { term: "Dipesan Sementara", description: "Slot yang direservasi oleh pesanan menunggu bayar/verifikasi." },
                { term: "Libur (Ditutup)", description: "Mengunci PO baru tanpa membatalkan PO lama yang sudah masuk." },
              ]} />
          </>
        }
      >
        {quotasQuery.isError ? <ErrorState message={quotasQuery.error instanceof Error ? quotasQuery.error.message : "Gagal memuat kuota harian PO."} onRetry={() => void queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] })} /> : null}
        {outletsQuery.isError ? <ErrorState message="Gagal memuat daftar outlet." onRetry={() => void outletsQuery.refetch()} /> : null}
        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

        <CraftTable<PoQuotaRow>
          tableId="tenant-po-quotas" tier="enterprise" language="id" data={rows} isLoading={quotasQuery.isLoading}
          searchPlaceholder="Cari tanggal atau nama outlet..."
          emptyMessage="Belum ada kuota mendatang. Klik Generate Massal atau + Atur Kuota PO."
          onRefresh={() => void queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] })}
          defaultSort={{ key: "target_date", direction: "asc" }}
          columns={[
            {
              key: "target_date", label_id: "Tanggal", label_en: "Target Date", sortable: true,
              render: (_v, row) => (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums">{row.target_date}</span>
                  {row.is_closed ? <StatusBadge label="Libur" tone="danger" dot /> : null}
                </div>
              ),
            },
            { key: "outlet_name", label_id: "Outlet", label_en: "Outlet", sortable: true },
            {
              key: "quota_limit", label_id: "Kapasitas Terpakai", label_en: "Utilization", sortable: true,
              render: (_v, row) => {
                const used = row.quota_reserved + row.quota_confirmed;
                const pct = row.quota_limit > 0 ? Math.min(100, Math.round((used / row.quota_limit) * 100)) : 0;
                const tone = row.is_closed || pct >= 100 ? "bg-[var(--danger)]" : pct >= 70 ? "bg-[var(--warning)]" : "bg-[var(--success)]";
                return (
                  <div className="w-36 space-y-1">
                    <div className="flex justify-between font-mono text-[10px] tabular-nums"><span>{used}/{row.quota_limit}</span><span>{pct}%</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]"><div className={`h-full rounded-full ${tone}`} style={{ width: `${row.is_closed ? 100 : pct}%` }} /></div>
                  </div>
                );
              },
            },
            { key: "quota_reserved", label_id: "Sementara", label_en: "Reserved", sortable: true, align: "right" as const },
            { key: "quota_confirmed", label_id: "Terkonfirmasi", label_en: "Confirmed", sortable: true, align: "right" as const },
            {
              key: "quota_available", label_id: "Sisa", label_en: "Available", sortable: true, align: "right" as const,
              render: (_v, row) => <span className={`font-mono font-bold tabular-nums ${row.is_closed ? "text-[var(--danger-fg)]" : "text-[var(--primary)]"}`}>{row.is_closed ? "0" : String(row.quota_available ?? 0)}</span>,
            },
          ]}
          actions={isOwnerOrAdmin ? (row) => (
            <RowActions
              onEdit={() => { setOutletId(row.outlet_id); setTargetDate(row.target_date); setLimit(String(row.quota_limit)); setIsClosed(row.is_closed); setModalOpen(true); }}
              editLabel={`Edit kuota ${row.target_date}`}
              editDisabled={row.target_date < todayIso}
              editDisabledReason="Tanggal lampau tidak dapat diubah"
              overflowItems={[{ id: "toggle-closed", label: row.is_closed ? "Buka Kembali Tanggal" : "Tandai Libur / Tutup PO", danger: !row.is_closed, disabled: busy, onSelect: () => void handleToggleClosed(row) }]}
            />
          ) : undefined}
        />
      </SplitSidebarLayout>

      <DetailDrawer open={modalOpen} onClose={() => setModalOpen(false)} variant="modal" maxWidthClass="max-w-md" title="Atur Kuota Harian PO" subtitle="Simpan atau perbarui kapasitas maksimum PO per tanggal.">
        <form onSubmit={handleSubmit} className="space-y-3">
          <CraftSelect id="po-quota-outlet" label="Outlet" value={resolvedOutletId} onChange={setOutletId} placeholder="Pilih outlet" options={outlets.map((o) => ({ value: o.id, label: o.name }))} />
          <div className="space-y-1.5">
            <label htmlFor="po-quota-date" className="block text-xs font-semibold text-[var(--text)]">Tanggal Target *</label>
            <CraftDateInput id="po-quota-date" ariaLabel="Tanggal Target" value={targetDate} min={todayIso} allowClear={false} required onChange={setTargetDate} />
          </div>
          <label htmlFor="po-quota-limit" className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text)]">Batas Kuota (Unit) *</span>
            <FormattedNumberInput id="po-quota-limit" allowDecimal={false} required value={limit} onValueChange={setLimit} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums" />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
            <input type="checkbox" checked={isClosed} onChange={(e) => setIsClosed(e.target.checked)} className="h-4 w-4 rounded accent-[var(--primary)]" />
            Tutup tanggal ini untuk pesanan PO baru (Libur)
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>Batal</ActionButton>
            <ActionButton type="submit" disabled={busy || !resolvedOutletId}>{busy ? "Menyimpan..." : "Simpan Kuota"}</ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <PoQuotaBulkModal open={bulkOpen} outlets={outlets} defaultOutletId={activeOutletId ?? outlets[0]?.id ?? ""} todayIso={todayIso} busy={busy} onClose={() => setBulkOpen(false)}
        onSubmit={(payload) => void (async () => {
          setBusy(true); setFeedback(null);
          try {
            const res = await bulkUpsertPoQuotas(auth, payload);
            setBulkOpen(false);
            setFeedback({ kind: "success", text: `Generator selesai: ${res.data.affected_count} tanggal diperbarui, ${res.data.skipped_count} dilewati.` });
            await queryClient.invalidateQueries({ queryKey: ["po-quotas", tenantId] });
          } catch (err) {
            setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal menjalankan generator massal." });
          } finally { setBusy(false); }
        })()} />
    </section>
  );
}
