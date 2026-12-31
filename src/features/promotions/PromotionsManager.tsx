"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton, AlertTriangle, ConfirmDialog, EmptyState, ErrorState, FeedbackBanner,
  Maximize2, Minimize2, MoneyText, RowActions, StatCard, StatusBadge, SurfaceCard,
} from "@craftelist/ui/primitives";
import { SalesSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  deletePromotion, getMyRbacPermissions, getPromotionSummary, listPromotions,
  reconcilePromotions, togglePromotionActive,
  type PromoEffectiveStatus, type PromotionRecord,
} from "@/lib/promotions-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { PromoDetailDrawer } from "./PromoDetailDrawer";
import { PromoUsageChart } from "./PromoUsageChart";
import {
  buildPromoFilterChips, CHANNEL_SCOPE_LABELS, formatDateId,
  formatPromoBenefitSummary, PROMO_STATUS_META, PROMO_TYPE_LABELS,
} from "./promotions-utils";

type PromoRow = PromotionRecord & Record<string, unknown>;
const PAGE_SIZE = 20;

export function PromotionsManager() {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const enabled = Boolean(accessToken && activeTenantId);
  const { activeOutletId, activeOutlet, isError: outletErr, refetch: refetchOutlets } = useActiveOutlet();

  const [statusFilter, setStatusFilter] = useState<PromoEffectiveStatus | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [detailPromo, setDetailPromo] = useState<PromotionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromotionRecord | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  const rbacQuery = useQuery({ queryKey: ["rbac-me", activeTenantId], queryFn: () => getMyRbacPermissions(auth), enabled });
  const summaryQuery = useQuery({
    queryKey: ["promotion-summary", activeTenantId, activeOutletId ?? "all"],
    queryFn: () => getPromotionSummary(auth, activeOutletId),
    enabled,
  });
  const listQuery = useQuery({
    queryKey: ["promotions", activeTenantId, activeOutletId ?? "all", statusFilter, search, page],
    queryFn: () => listPromotions(auth, {
      outletId: activeOutletId, status: statusFilter, search, page, perPage: PAGE_SIZE,
    }),
    enabled,
  });

  const perms = rbacQuery.data?.data;
  const canGlobal = Boolean(perms?.can_manage_global);
  const canCreate = Boolean(perms?.can_manage_outlet || canGlobal);
  const canMutateRow = (row: PromotionRecord) => canGlobal || (Boolean(perms?.can_manage_outlet) && Boolean(row.outlet_id));

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["promotions"] });
    void qc.invalidateQueries({ queryKey: ["promotion-summary"] });
    void qc.invalidateQueries({ queryKey: ["promotion-redemptions"] });
  };

  const toggleMut = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) => togglePromotionActive(auth, id, next),
    onSuccess: (_, v) => { setFeedback({ kind: "success", text: v.next ? "Promo diaktifkan kembali." : "Promo dinonaktifkan." }); invalidateAll(); },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mengubah status promo." }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deletePromotion(auth, id),
    onSuccess: () => { setDeleteTarget(null); setFeedback({ kind: "success", text: "Promo berhasil dihapus." }); invalidateAll(); },
    onError: (e) => { setDeleteTarget(null); setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus promo." }); },
  });

  const reconcileMut = useMutation({
    mutationFn: () => reconcilePromotions(auth),
    onSuccess: (res) => { setFeedback({ kind: "success", text: `Rekonsiliasi selesai: ${res.data.reconciled_count} promo disinkronkan (selisih ${res.data.total_delta}).` }); invalidateAll(); },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal merekonsiliasi kuota promo." }),
  });

  const summary = summaryQuery.data?.data;
  const rows = listQuery.data?.data ?? [];
  const totalCount = listQuery.data?.meta?.total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const statusChips = useMemo(() => buildPromoFilterChips(summary), [summary]);

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola promo & voucher." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--on-primary)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }

  const columns: CraftTableProps<PromoRow>["columns"] = [
    {
      key: "code", label_id: "Kode & Kampanye", label_en: "Code", sortable: true,
      render: (_v, row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.code}</p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">{row.title || PROMO_TYPE_LABELS[row.promo_type]}</p>
        </div>
      ),
    },
    {
      key: "promo_type", label_id: "Skema & Potongan", label_en: "Benefit", sortable: true,
      render: (_v, row) => (
        <div>
          <p className="font-mono text-xs font-semibold tabular-nums text-[var(--text)]">{formatPromoBenefitSummary(row)}</p>
          <p className="text-[10px] text-[var(--text-muted)]">
            {PROMO_TYPE_LABELS[row.promo_type]}{row.promo_type === "BUNDLE" && row.bundle_items.length > 0 ? ` (${row.bundle_items.length} SKU)` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "outlet_name", label_id: "Cakupan & Kanal", label_en: "Scope",
      render: (_v, row) => (
        <div className="space-y-0.5 text-[11px]">
          <p className="font-medium text-[var(--text)]">{row.outlet_name || "Semua Cabang"}</p>
          <p className="text-[10px] text-[var(--text-muted)]">{CHANNEL_SCOPE_LABELS[row.channel_scope]}</p>
        </div>
      ),
    },
    {
      key: "min_order_amount", label_id: "Min. Belanja", label_en: "Min Order", align: "right",
      render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono text-xs tabular-nums" />,
    },
    {
      key: "quota_used", label_id: "Kuota", label_en: "Quota", align: "right",
      render: (v, row) => (
        <div className="font-mono text-xs tabular-nums">
          <p>{String(v ?? 0)} / {row.quota_total ?? "∞"}</p>
          {row.max_uses_per_customer ? <p className="text-[10px] text-[var(--text-muted)]">maks {row.max_uses_per_customer}×/org</p> : null}
        </div>
      ),
    },
    {
      key: "valid_until", label_id: "Masa Berlaku", label_en: "Validity", sortable: true,
      render: (_v, row) => <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">{formatDateId(row.valid_from)} – {formatDateId(row.valid_until)}</span>,
    },
    {
      key: "effective_status", label_id: "Status", label_en: "Status", sortable: true,
      render: (_v, row) => {
        const m = PROMO_STATUS_META[row.effective_status] ?? { label: row.effective_status, tone: "neutral" as const };
        return <StatusBadge label={m.label} tone={m.tone} dot />;
      },
    },
  ];

  return (
    <section className={isFullscreen ? "fixed inset-0 z-40 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-4"}>
      <PageHeader
        title="Promo, Voucher & Paket Bundling"
        subtitle="Kelola kampanye diskon, plafon potongan, paket bundling SKU, dan ledger pemakaian anti-kebocoran kuota."
        scopeBadge={<StatusBadge label={activeOutlet ? `Cakupan: ${activeOutlet.name}` : "Semua Cabang"} tone={activeOutlet ? "info" : "neutral"} />}
        actions={
          <>
            <button type="button" onClick={() => setIsFullscreen((v) => !v)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]">
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {isFullscreen ? "Keluar" : "Layar Penuh"}
            </button>
            {canCreate ? (
              <Link href="/promotions/create">
                <ActionButton type="button" className="min-h-10">+ Buat Promo</ActionButton>
              </Link>
            ) : null}
          </>
        }
      />

      {!isFullscreen ? <SalesSubNav /> : null}

      {outletErr ? <ErrorState message="Gagal memuat daftar outlet." onRetry={() => void refetchOutlets()} /> : null}
      {summaryQuery.isError ? <ErrorState message="Gagal memuat ringkasan KPI promo." onRetry={() => void summaryQuery.refetch()} /> : null}
      {listQuery.isError ? <ErrorState message={listQuery.error.message} onRetry={() => void listQuery.refetch()} /> : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {summary && summary.drift_count > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-4 py-2.5 text-xs text-[var(--danger-fg)]">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Terdeteksi selisih counter pada <strong>{summary.drift_count}</strong> promo ({summary.total_drift_slots} slot vs ledger pesanan).
          </span>
          {canGlobal ? (
            <ActionButton type="button" variant="danger" disabled={reconcileMut.isPending} onClick={() => reconcileMut.mutate()}>
              Rekonsiliasi Sekarang
            </ActionButton>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
        <StatCard compact label="Aktif Riil" value={summary?.active_now_count ?? 0} subtitle={`${summary?.scheduled_count ?? 0} terjadwal`} tone="success" loading={summaryQuery.isLoading} />
        <StatCard compact label="Habis / Lewat" value={(summary?.exhausted_count ?? 0) + (summary?.expired_count ?? 0)} subtitle={`${summary?.inactive_count ?? 0} nonaktif`} tone="warning" loading={summaryQuery.isLoading} />
        <StatCard compact label="Total Pemakaian" value={summary?.total_used ?? 0} subtitle="Order berdiskon" tone="info" loading={summaryQuery.isLoading} />
        <StatCard compact label="Diskon Diberikan" value={`Rp ${Math.round(Number(summary?.total_discount_given ?? 0)).toLocaleString("id-ID")}`} subtitle="Status APPLIED" tone="neutral" loading={summaryQuery.isLoading} />
        <StatCard compact label="Integritas Kuota" value={summary?.drift_count ? `${summary.drift_count} Drift` : "Sinkron"} subtitle="Ledger vs counter" tone={summary?.drift_count ? "danger" : "success"} loading={summaryQuery.isLoading} />
      </div>

      {summary && summary.top_usage.length > 0 ? (
        <PromoUsageChart points={summary.top_usage} onSelectPromo={(id) => { const found = rows.find((r) => r.id === id); if (found) setDetailPromo(found); }} />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {statusChips.map((chip) => (
            <button
              key={chip.id || "__all__"}
              type="button"
              onClick={() => { setStatusFilter(chip.id as PromoEffectiveStatus | ""); setPage(1); }}
              className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition ${
                statusFilter === chip.id
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]"
              }`}
            >
              {chip.label} <span className="ml-1 font-mono opacity-80">{chip.count}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Cari kode atau judul kampanye..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs sm:w-64"
        />
      </div>

      <CraftTable<PromoRow>
        tableId="tenant-promotions-table" tier="enterprise" language="id"
        data={rows as PromoRow[]} isLoading={listQuery.isLoading}
        searchPlaceholder="Filter halaman ini..."
        emptyMessage="Belum ada promo sesuai filter. Klik + Buat Promo untuk menambahkan kampanye."
        enableExport exportFilename="craftelist-promotions" enableColumnToggle
        onRefresh={invalidateAll}
        onDuplicateRow={canCreate ? (row) => router.push(`/promotions/create?duplicate=${encodeURIComponent(row.id)}`) : undefined}
        columns={columns}
        actions={(row) => (
          <RowActions
            onView={() => setDetailPromo(row)}
            viewLabel="Lihat detail & pesanan pengguna promo"
            onEdit={canMutateRow(row) ? () => router.push(`/promotions/${row.id}/edit`) : undefined}
            editLabel="Edit promo"
            onDelete={canMutateRow(row) ? () => setDeleteTarget(row) : undefined}
            deleteLabel="Hapus promo"
            deleteDisabled={deleteMut.isPending}
            overflowItems={canMutateRow(row) ? [{
              id: "toggle", label: row.is_active ? "Nonaktifkan Promo" : "Aktifkan Kembali",
              disabled: toggleMut.isPending,
              onSelect: () => toggleMut.mutate({ id: row.id, next: !row.is_active }),
            }] : []}
          />
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span className="tabular-nums">Total <strong className="text-[var(--text)]">{totalCount}</strong> promo · Halaman <strong className="text-[var(--text)]">{page}</strong> / {totalPages}</span>
        <div className="flex gap-2">
          <ActionButton type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</ActionButton>
          <ActionButton type="button" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Berikutnya</ActionButton>
        </div>
      </div>

      <PromoDetailDrawer auth={auth} tenantId={activeTenantId} promo={detailPromo} canEdit={Boolean(detailPromo && canMutateRow(detailPromo))} onClose={() => setDetailPromo(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)} title={`Hapus Promo "${deleteTarget?.code ?? ""}"?`}
        description="Kode promo akan dinonaktifkan secara aman tanpa mengubah histori transaksi lama."
        confirmLabel="Hapus" danger loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </section>
  );
}
