"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  DetailDrawer,
  EmptyState,
  ErrorState,
  MoneyText,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { SplitSidebarLayout } from "@/components/SplitSidebarLayout";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import {
  createPromotion,
  deletePromotion,
  listPromotions,
  togglePromotionActive,
  updatePromotion,
  type PromoType,
  type PromotionRecord,
} from "@/lib/f6b-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type PromoRow = PromotionRecord & Record<string, unknown>;
type FeedbackState = { kind: "success" | "error"; text: string } | null;

const PROMO_TYPE_LABELS: Record<string, string> = {
  PERCENT: "Persentase",
  FIXED_AMOUNT: "Nominal Tetap",
  BUNDLE: "Bundling",
};

export function PromotionsManager() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const { outlets, activeOutletId, activeOutlet } = useActiveOutlet();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PromotionRecord | null>(null);
  const [code, setCode] = useState("");
  const [promoType, setPromoType] = useState<PromoType>("PERCENT");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrder, setMinOrder] = useState("50000");
  const [quotaTotal, setQuotaTotal] = useState("100");
  const [validDays, setValidDays] = useState("30");
  const [targetOutletId, setTargetOutletId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<PromotionRecord | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const query = useQuery({
    queryKey: ["promotions", activeTenantId, activeOutletId],
    queryFn: () => listPromotions(auth, undefined, activeOutletId),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const openCreateModal = () => {
    setEditing(null);
    setCode("");
    setPromoType("PERCENT");
    setDiscountValue("10");
    setMinOrder("50000");
    setQuotaTotal("100");
    setValidDays("30");
    setTargetOutletId(activeOutletId ?? "");
    setModalOpen(true);
  };

  const openEditModal = (row: PromotionRecord) => {
    setEditing(row);
    setCode(row.code);
    setPromoType(row.promo_type);
    setDiscountValue(String(Number(row.discount_value)));
    setMinOrder(String(Number(row.min_order_amount)));
    setQuotaTotal(row.quota_total != null ? String(row.quota_total) : "");
    setTargetOutletId(row.outlet_id ?? "");
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      if (editing) {
        return updatePromotion(auth, editing.id, {
          outlet_id: targetOutletId || null,
          apply_all_outlets: !targetOutletId,
          discount_value: discountValue.trim(),
          min_order_amount: minOrder.trim() || "0",
          quota_total: quotaTotal.trim() ? Number(quotaTotal) : undefined,
        });
      }
      const now = new Date();
      const until = new Date(now.getTime() + Math.max(1, Number(validDays || 30)) * 86400000);
      return createPromotion(auth, {
        outlet_id: targetOutletId || null,
        code: code.trim().toUpperCase(),
        promo_type: promoType,
        discount_value: discountValue.trim(),
        min_order_amount: minOrder.trim() || "0",
        quota_total: quotaTotal.trim() ? Number(quotaTotal) : null,
        valid_from: now.toISOString(),
        valid_until: until.toISOString(),
        is_active: true,
      });
    },
    onSuccess: () => {
      const wasEdit = Boolean(editing);
      setEditing(null);
      setCode("");
      setModalOpen(false);
      setFeedback({
        kind: "success",
        text: wasEdit ? "Promo / voucher berhasil diperbarui." : "Promo / voucher berhasil dibuat.",
      });
      void qc.invalidateQueries({ queryKey: ["promotions"] });
    },
    onError: (e) =>
      setFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal menyimpan promo.",
      }),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) => togglePromotionActive(auth, id, next),
    onSuccess: (_, vars) => {
      setFeedback({
        kind: "success",
        text: vars.next ? "Promo diaktifkan kembali." : "Promo dinonaktifkan.",
      });
      void qc.invalidateQueries({ queryKey: ["promotions"] });
    },
    onError: (e) =>
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mengubah status promo." }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deletePromotion(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ kind: "success", text: "Promo berhasil dihapus." });
      void qc.invalidateQueries({ queryKey: ["promotions"] });
    },
    onError: (e) => {
      setDeleteTarget(null);
      setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menghapus promo." });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState
          title="Sesi tenant belum aktif"
          description="Masuk terlebih dahulu untuk mengelola promo & voucher."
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

  const rows = query.data?.data ?? [];
  const activeCount = rows.filter((r) => r.is_active).length;
  const totalUsed = rows.reduce((sum, r) => sum + Number(r.quota_used ?? 0), 0);

  const columns: CraftTableProps<PromoRow>["columns"] = [
    {
      key: "code",
      label_id: "Kode",
      label_en: "Code",
      sortable: true,
      render: (v) => <span className="font-mono font-bold text-[var(--primary)]">{String(v)}</span>,
    },
    {
      key: "promo_type",
      label_id: "Tipe",
      label_en: "Type",
      sortable: true,
      render: (v) => (
        <span className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text)]">
          {PROMO_TYPE_LABELS[String(v ?? "")] ?? String(v ?? "")}
        </span>
      ),
    },
    {
      key: "outlet_name",
      label_id: "Cakupan Outlet",
      label_en: "Outlet Scope",
      sortable: true,
      render: (_v, row) => (
        <span className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
          {row.outlet_name || "Semua Cabang"}
        </span>
      ),
    },
    {
      key: "discount_value",
      label_id: "Diskon",
      label_en: "Discount",
      align: "right",
      render: (v, row) =>
        row.promo_type === "PERCENT" ? (
          <span className="font-mono tabular-nums">{Number(v)}%</span>
        ) : (
          <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />
        ),
    },
    {
      key: "min_order_amount",
      label_id: "Min. Belanja",
      label_en: "Min. Order",
      align: "right",
      render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
    },
    {
      key: "quota_used",
      label_id: "Kuota",
      label_en: "Quota",
      align: "right",
      render: (v, row) => (
        <span className="font-mono tabular-nums">
          {String(v ?? 0)} / {row.quota_total ?? "∞"}
        </span>
      ),
    },
    {
      key: "is_active",
      label_id: "Status",
      label_en: "Status",
      sortable: true,
      render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />,
    },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text)]">Promo, Voucher &amp; Paket Bundling</h1>
            <StatusBadge
              label={activeOutlet ? `Cakupan: ${activeOutlet.name}` : "Semua Cabang"}
              tone={activeOutlet ? "info" : "neutral"}
            />
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Kelola kode diskon global maupun khusus cabang dengan penguncian kuota otomatis di server.
          </p>
        </div>
        <ActionButton type="button" onClick={openCreateModal} className="min-h-10 shrink-0">
          + Buat Promo
        </ActionButton>
      </header>

      <SplitSidebarLayout
        sidebar={
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <StatCard label="Total Promo" value={rows.length} tone="neutral" loading={query.isLoading} />
              <StatCard label="Promo Aktif" value={activeCount} tone="success" loading={query.isLoading} />
              <StatCard label="Total Pemakaian" value={totalUsed} subtitle="Kali digunakan" tone="info" loading={query.isLoading} />
            </div>

            <ContextualGuideBanner
              compact
              storageKey="promotions-guide"
              defaultOpen
              title="Panduan Promo & Kuota Voucher"
              summary="Kode promo divalidasi langsung di sisi server dengan penguncian kuota agar tidak melampaui batas pemakaian."
              items={[
                { term: "Persentase & Nominal", description: "Berlaku untuk seluruh pesanan yang memenuhi minimum belanja." },
                { term: "Bundling", description: "Otomatis aktif bila keranjang memuat minimal 2 item." },
              ]}
            />
          </>
        }
      >
        {query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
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

        <CraftTable<PromoRow>
          tableId="tenant-promotions-table"
          tier="enterprise"
          language="id"
          data={rows as PromoRow[]}
          isLoading={query.isLoading}
          searchPlaceholder="Cari kode atau tipe promo..."
          emptyMessage="Belum ada promo aktif. Klik + Buat Promo untuk menambahkan kode voucher."
          enableExport
          exportFilename="craftelist-promotions"
          enableColumnToggle
          onRefresh={() => void query.refetch()}
          columns={columns}
          actions={(row) => (
            <RowActions
              primaryAction={
                <button
                  type="button"
                  disabled={toggleMut.isPending}
                  onClick={() => toggleMut.mutate({ id: String(row.id), next: !row.is_active })}
                  className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:bg-[var(--surface-elevated)] disabled:opacity-50"
                >
                  {row.is_active ? "Nonaktifkan" : "Aktifkan"}
                </button>
              }
              onEdit={() => openEditModal(row)}
              editLabel="Ubah cakupan & kuota promo"
              onDelete={() => setDeleteTarget(row)}
              deleteLabel="Hapus promo"
              deleteDisabled={deleteMut.isPending}
            />
          )}
        />
      </SplitSidebarLayout>

      <DetailDrawer
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        variant="modal"
        maxWidthClass="max-w-lg"
        title={editing ? `Edit Promo "${editing.code}"` : "Buat Promo / Voucher Baru"}
        subtitle="Kode diskon tervalidasi langsung di server termasuk batas outlet dan kuota."
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Kode Voucher *</span>
              <input
                required
                disabled={Boolean(editing)}
                placeholder="mis. HEMAT10"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm uppercase disabled:opacity-60"
              />
            </label>
            <CraftSelect
              id="promo-outlet-scope"
              label="Berlaku di Outlet"
              value={targetOutletId}
              onChange={setTargetOutletId}
              options={[
                { value: "", label: "Semua Cabang (Global)" },
                ...outlets.map((o) => ({ value: o.id, label: o.name })),
              ]}
            />
            {!editing ? (
              <CraftSelect
                id="promo-type"
                label="Tipe Promo"
                value={promoType}
                onChange={(v) => setPromoType(v as PromoType)}
                options={[
                  { value: "PERCENT", label: "Persentase (%)" },
                  { value: "FIXED_AMOUNT", label: "Nominal (Rp)" },
                  { value: "BUNDLE", label: "Bundling (Min 2 Item)" },
                ]}
              />
            ) : null}
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Nilai Diskon *</span>
              <input
                required
                type="number"
                min="1"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Min. Belanja (Rp)</span>
              <input
                type="number"
                min="0"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Kuota Pemakaian</span>
              <input
                type="number"
                min="1"
                value={quotaTotal}
                onChange={(e) => setQuotaTotal(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
              />
            </label>
            {!editing ? (
              <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Masa Berlaku (Hari)</span>
                <input
                  type="number"
                  min="1"
                  value={validDays}
                  onChange={(e) => setValidDays(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                />
              </label>
            ) : null}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => {
                setModalOpen(false);
                setEditing(null);
              }}
            >
              Batal
            </ActionButton>
            <ActionButton type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Buat Promo"}
            </ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Promo "${deleteTarget?.code ?? ""}"?`}
        description="Kode promo akan dinonaktifkan secara aman tanpa mengubah histori transaksi lama."
        confirmLabel="Hapus"
        danger
        loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
