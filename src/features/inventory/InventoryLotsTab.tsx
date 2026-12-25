"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton,
  ConfirmDialog,
  ContextualGuideBanner,
  CraftSelect,
  ErrorState,
  formatIdr,
  InfoTooltip,
  ItemThumbnail,
  MoneyText,
  RowActions,
  StatCard,
  StatusBadge,
  SurfaceCard,
  type StatusTone,
} from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { formatIndoDateShort, getLocalTodayIso } from "@/lib/date-utils";
import type { MasterRefItem } from "@/lib/f3-api";
import {
  listInventoryLots,
  writeOffInventoryLot,
  type InventoryLotDto,
  type WriteOffSourceContext,
} from "@/lib/f4-api";
import { InventoryTabLayout } from "./InventoryTabLayout";
import {
  formatQty,
  getExpiryState,
  LOT_SOURCE_META,
  sumDecimalStrings,
  TEMP_ZONE_LABEL,
  WRITEOFF_OPTIONS,
  type FeedbackState,
} from "./inventory-labels";
import { LotDetailDrawer } from "./LotDetailDrawer";

type LotRow = InventoryLotDto & Record<string, unknown>;

export function InventoryLotsTab({ auth }: { auth: TenantAuthOptions }) {
  const qc = useQueryClient();
  const [outletFilter, setOutletFilter] = useState("");
  const [expDays, setExpDays] = useState("");
  const [detailLotId, setDetailLotId] = useState<string | null>(null);
  const [woTarget, setWoTarget] = useState<InventoryLotDto | null>(null);
  const [woQty, setWoQty] = useState("");
  const [woReasonId, setWoReasonId] = useState("");
  const [woCtx, setWoCtx] = useState<WriteOffSourceContext>("SPOILAGE");
  const [woNotes, setWoNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const lotsQ = useQuery({
    queryKey: ["tenant", "inventory-lots", auth.tenantId, outletFilter, expDays],
    queryFn: () =>
      listInventoryLots(auth, {
        outletId: outletFilter || undefined,
        expiringWithinDays: expDays ? Number(expDays) : undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/outlets?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });
  const reasonsQ = useQuery({
    queryKey: ["tenant", "masters", "waste-reasons", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/waste-reasons?page=1&per_page=50", { method: "GET" }, auth),
    enabled: Boolean(auth.token && auth.tenantId),
  });

  const woMut = useMutation({
    mutationFn: () =>
      writeOffInventoryLot(auth, {
        inventory_lot_id: woTarget!.id,
        waste_reason_id: woReasonId,
        qty_written_off: woQty.trim(),
        source_context: woCtx,
        notes: woNotes.trim() || null,
      }),
    onSuccess: () => {
      setConfirmOpen(false);
      setWoTarget(null);
      setWoQty("");
      setWoReasonId("");
      setWoNotes("");
      setFeedback({ kind: "success", text: "Penghapusan stok (write-off) berhasil dicatat." });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-lots"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "lot-detail"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "inventory-alerts"] });
      void qc.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (err) => {
      setConfirmOpen(false);
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mencatat write-off lot.",
      });
    },
  });

  function startWriteOff(row: InventoryLotDto) {
    setWoTarget(row);
    setWoQty(row.qty_remaining);
    setWoCtx(getExpiryState(row.expiry_date).kind === "expired" ? "EXPIRED" : "SPOILAGE");
    setFeedback(null);
  }

  function handleRequestConfirm(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!woReasonId) {
      setFeedback({ kind: "error", text: "Alasan waste wajib dipilih sebelum write-off." });
      return;
    }
    if (!woQty.trim() || Number(woQty) <= 0) {
      setFeedback({ kind: "error", text: "Jumlah write-off harus lebih besar dari 0." });
      return;
    }
    setConfirmOpen(true);
  }

  const today = useMemo(() => getLocalTodayIso(), []);
  const lots = lotsQ.data?.data ?? [];
  const totalValueStr = sumDecimalStrings(lots.map((l) => l.remaining_value));
  const conflictOrExpiredLots = lots.filter(
    (l) => l.has_negative_conflict || (Number(l.qty_remaining) > 0 && getExpiryState(l.expiry_date, today).kind === "expired"),
  );
  const conflictOrExpiredCount = conflictOrExpiredLots.length;
  const conflictOrExpiredValueStr = sumDecimalStrings(conflictOrExpiredLots.map((l) => l.remaining_value));
  const refError = outletsQ.error ?? reasonsQ.error;

  const filterChips = useMemo(() => {
    const purCnt = lots.filter((l) => l.source_type === "PURCHASE").length;
    const prodCnt = lots.filter((l) => l.source_type === "PRODUCTION").length;
    const trfCnt = lots.filter((l) => l.source_type === "TRANSFER").length;
    const expCnt = lots.filter((l) => Number(l.qty_remaining) > 0 && getExpiryState(l.expiry_date).kind === "expired").length;
    return [
      { id: "__all__", label_id: "Semua", label_en: "All", count: lots.length, filterFn: () => true },
      ...(expCnt > 0
        ? [{ id: "EXPIRED", label_id: "Kedaluwarsa", label_en: "Expired", count: expCnt, filterFn: (r: LotRow) => Number(r.qty_remaining) > 0 && getExpiryState(r.expiry_date).kind === "expired" }]
        : []),
      ...(purCnt > 0
        ? [{ id: "PURCHASE", label_id: "Pembelian", label_en: "Purchase", count: purCnt, filterFn: (r: LotRow) => r.source_type === "PURCHASE" }]
        : []),
      ...(prodCnt > 0
        ? [{ id: "PRODUCTION", label_id: "Produksi", label_en: "Production", count: prodCnt, filterFn: (r: LotRow) => r.source_type === "PRODUCTION" }]
        : []),
      ...(trfCnt > 0
        ? [{ id: "TRANSFER", label_id: "Transfer", label_en: "Transfer", count: trfCnt, filterFn: (r: LotRow) => r.source_type === "TRANSFER" }]
        : []),
    ];
  }, [lots]);

  return (
    <InventoryTabLayout
      sidebar={
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
            <StatCard label="Total Lot Aktif" value={lots.length} subtitle={`Total ${formatIdr(totalValueStr)}`} tone="neutral" loading={lotsQ.isLoading} />
            <StatCard label="Total Nilai Stok" value={formatIdr(totalValueStr)} subtitle={`${lots.length} lot persediaan tercatat`} tone="primary" loading={lotsQ.isLoading} />
            <StatCard
              label="Kedaluwarsa / Konflik"
              value={conflictOrExpiredCount}
              subtitle={conflictOrExpiredCount > 0 ? `Nilai terdampak ${formatIdr(conflictOrExpiredValueStr)}` : "Tidak ada lot bermasalah"}
              tone={conflictOrExpiredCount > 0 ? "danger" : "success"}
              pulse={conflictOrExpiredCount > 0}
              loading={lotsQ.isLoading}
            />
          </div>

          <SurfaceCard className="space-y-3 p-3.5">
            <CraftSelect
              id="lot-outlet-filter"
              label="Filter Outlet"
              value={outletFilter}
              onChange={setOutletFilter}
              options={[
                { value: "", label: "Semua Outlet" },
                ...(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: o.name })),
              ]}
            />
            <div className="space-y-1.5">
              <label htmlFor="lot-exp-days" className="block text-xs font-semibold text-[var(--text)]">
                Kedaluwarsa ≤ N Hari
              </label>
              <input
                id="lot-exp-days"
                value={expDays}
                onChange={(e) => setExpDays(e.target.value)}
                type="number"
                min={0}
                placeholder="Mis. 7"
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
              />
            </div>
          </SurfaceCard>

          <ContextualGuideBanner
            storageKey="lots-fefo"
            title="Apa itu Lot FEFO & Write-Off?"
            summary="Melacak setiap batch bahan maupun produk jadi beserta tanggal kedaluwarsa dan harga beli aslinya agar stok segar dan akurat."
            compact
            defaultOpen
            items={[
              { term: "FEFO (First Expired, First Out)", description: "Stok paling cepat kedaluwarsa dipotong lebih dulu saat produksi atau penjualan." },
              { term: "Write-Off (Hapus Stok)", description: "Mencatat pembuangan stok basi/rusak agar tidak ikut terpakai dan masuk analitik waste." },
              { term: "Nilai Sisa", description: "Sisa Qty × Biaya Aktual per satuan dasar." },
            ]}
          />
        </>
      }
    >
      {refError ? (
        <ErrorState
          message={refError instanceof Error ? refError.message : "Gagal memuat filter outlet atau alasan waste."}
          onRetry={() => {
            void outletsQ.refetch();
            void reasonsQ.refetch();
          }}
        />
      ) : null}

      {woTarget ? (
        <SurfaceCard className="space-y-3 border-[var(--danger)]/35">
          <h3 className="text-sm font-bold text-[var(--text)]">
            Write-Off Lot: {woTarget.lot_code} ({woTarget.item_name} — sisa{" "}
            {formatQty(woTarget.qty_remaining, woTarget.base_unit_code)})
          </h3>
          <form onSubmit={handleRequestConfirm} className="grid gap-3 md:grid-cols-4 md:items-end">
            <div className="space-y-1.5">
              <label htmlFor="wo-qty" className="block text-xs font-semibold text-[var(--text)]">
                Jumlah ({woTarget.base_unit_code}, maks {formatQty(woTarget.qty_remaining)})
              </label>
              <input
                id="wo-qty"
                type="number"
                min="0.0001"
                step="0.0001"
                max={woTarget.qty_remaining}
                value={woQty}
                onChange={(e) => setWoQty(e.target.value)}
                required
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
              />
            </div>
            <CraftSelect
              id="wo-reason"
              label="Alasan Waste"
              value={woReasonId}
              onChange={setWoReasonId}
              placeholder="Pilih alasan..."
              options={(reasonsQ.data?.data ?? []).map((r) => ({ value: r.id, label: r.name }))}
            />
            <CraftSelect
              id="wo-ctx"
              label="Kategori"
              value={woCtx}
              onChange={(v) => setWoCtx(v as WriteOffSourceContext)}
              options={WRITEOFF_OPTIONS}
            />
            <div className="space-y-1.5">
              <label htmlFor="wo-notes" className="block text-xs font-semibold text-[var(--text)]">
                Catatan
              </label>
              <input
                id="wo-notes"
                value={woNotes}
                onChange={(e) => setWoNotes(e.target.value)}
                placeholder="Opsional"
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
              />
            </div>
            <div className="flex gap-2 md:col-span-4">
              <ActionButton type="submit" variant="danger" disabled={woMut.isPending}>
                Lanjutkan Write-Off
              </ActionButton>
              <ActionButton type="button" variant="secondary" onClick={() => setWoTarget(null)}>
                Batal
              </ActionButton>
            </div>
          </form>
        </SurfaceCard>
      ) : null}

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {lotsQ.isError ? <ErrorState message={lotsQ.error.message} onRetry={() => void lotsQ.refetch()} /> : null}

      <CraftTable<LotRow>
        tableId="tenant-inventory-lots"
        tier="enterprise"
        language="id"
        data={lots as LotRow[]}
        isLoading={lotsQ.isLoading}
        searchPlaceholder="Cari kode lot, SKU, nama bahan, atau lokasi simpan..."
        emptyMessage="Belum ada lot persediaan."
        enableExport
        exportFilename="craftelist-inventory-lots"
        enableColumnToggle
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        filterChips={filterChips}
        onRowClick={(row) => setDetailLotId(row.id)}
        onRefresh={() => void lotsQ.refetch()}
        columns={[
          {
            key: "lot_code",
            label_id: "Lot & Bahan / Produk",
            label_en: "Lot & Item",
            sortable: true,
            render: (_v, row) => (
              <div className="flex items-center gap-3">
                <ItemThumbnail src={row.image_url} alt={row.item_name} itemType={row.item_type} size="md" />
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-[var(--primary)]">{row.lot_code}</p>
                  <p className="truncate text-xs font-medium text-[var(--text)]">
                    {row.item_name}{" "}
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">({row.item_sku})</span>
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">
                    {row.storage_location_name} · {row.outlet_name}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: "source_type",
            label_id: "Asal Lot",
            label_en: "Source",
            sortable: true,
            filterType: "select",
            render: (_v, row) => {
              const meta = LOT_SOURCE_META[row.source_type] ?? { label: row.source_type, tone: "info" as StatusTone };
              return (
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge
                    label={row.has_negative_conflict ? "Konflik Stok" : meta.label}
                    tone={row.has_negative_conflict ? "danger" : meta.tone}
                    dot
                  />
                  {row.source_ref_code ? (
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">{row.source_ref_code}</span>
                  ) : null}
                </div>
              );
            },
          },
          {
            key: "qty_remaining",
            label_id: "Sisa Qty",
            label_en: "Remaining",
            align: "right",
            sortable: true,
            render: (_v, row) => (
              <div className="flex flex-col items-end gap-0.5">
                <div className="flex items-center gap-1">
                  <span className="font-mono text-xs font-bold text-[var(--text)] tabular-nums">
                    {formatQty(row.qty_remaining, row.base_unit_code)}
                  </span>
                  <InfoTooltip
                    align="right"
                    title="Rincian Kuantitas Lot"
                    content={`Tersisa ${formatQty(row.qty_remaining, row.base_unit_code)} dari qty awal ${formatQty(row.qty_initial, row.base_unit_code)} (${row.base_unit_name}). Disimpan di ${row.storage_location_name}${row.temperature_zone ? ` — ${TEMP_ZONE_LABEL[row.temperature_zone] ?? row.temperature_zone}` : ""}.`}
                  />
                </div>
                <span className="text-[10px] text-[var(--text-muted)]">
                  dari {formatQty(row.qty_initial, row.base_unit_code)}
                </span>
              </div>
            ),
          },
          {
            key: "remaining_value",
            label_id: "Nilai Sisa",
            label_en: "Value",
            align: "right",
            sortable: true,
            render: (_v, row) => (
              <div className="flex flex-col items-end gap-0.5">
                <div className="flex items-center gap-1">
                  <MoneyText value={row.remaining_value} />
                  <InfoTooltip
                    align="right"
                    title="Cara Hitung Nilai Sisa"
                    content={`${formatQty(row.qty_remaining, row.base_unit_code)} × ${formatIdr(row.actual_unit_cost)}/${row.base_unit_code} ≈ ${formatIdr(row.remaining_value)}. Nilai awal batch: ${formatIdr(row.initial_total_value)}.`}
                  />
                </div>
                <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  {formatIdr(row.actual_unit_cost)}/{row.base_unit_code}
                </span>
              </div>
            ),
          },
          {
            key: "received_date",
            label_id: "Tgl. Masuk",
            label_en: "Received",
            sortable: true,
            render: (_v, row) => (
              <span className="font-mono text-xs text-[var(--text)] tabular-nums">
                {formatIndoDateShort(row.received_date)}
              </span>
            ),
          },
          {
            key: "expiry_date",
            label_id: "Kedaluwarsa",
            label_en: "Expiry",
            sortable: true,
            render: (_v, row) => {
              const exp = getExpiryState(row.expiry_date, today);
              return (
                <div className="flex flex-col items-start gap-1">
                  <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {formatIndoDateShort(row.expiry_date)}
                  </span>
                  {exp.kind === "expired" && Number(row.qty_remaining) > 0 ? (
                    <StatusBadge label={`Kedaluwarsa (${exp.label})`} tone="danger" />
                  ) : null}
                  {exp.kind === "soon" && Number(row.qty_remaining) > 0 ? (
                    <StatusBadge label={exp.label} tone="warning" />
                  ) : null}
                </div>
              );
            },
          },
        ]}
        actions={(row) => (
          <RowActions
            onView={() => setDetailLotId(row.id)}
            viewLabel="Lihat silsilah & riwayat mutasi lot"
            primaryAction={
              Number(row.qty_remaining) > 0 ? (
                <button
                  type="button"
                  onClick={() => startWriteOff(row)}
                  className="h-8 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)]/40 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                >
                  Write-Off
                </button>
              ) : null
            }
          />
        )}
      />

      <LotDetailDrawer
        auth={auth}
        lotId={detailLotId}
        onClose={() => setDetailLotId(null)}
        onRequestWriteOff={(id) => {
          const match = lots.find((l) => l.id === id);
          if (match) startWriteOff(match);
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Write-Off Lot?"
        description={
          woTarget
            ? `Lot ${woTarget.lot_code} akan dikurangi sebanyak ${formatQty(woQty, woTarget.base_unit_code)} secara permanen dan dicatat sebagai beban waste.`
            : ""
        }
        confirmLabel="Ya, Hapus Stok"
        danger
        loading={woMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => woMut.mutate()}
      />
    </InventoryTabLayout>
  );
}
