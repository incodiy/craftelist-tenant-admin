"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  DetailDrawer,
  DetailKeyValueGrid,
  ErrorState,
  ExternalLink,
  formatIdr,
  InfoTooltip,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  changeCapexStatus,
  disposeCapexAsset,
  getCapexProofUrl,
  getCapexSchedule,
  type CapexAssetDto,
  type CapexScheduleItemDto,
} from "@/lib/capex-api";
import { capexStatusMeta, depreciationStatusMeta } from "@/lib/capex-utils";

type SchedRow = CapexScheduleItemDto & { id: string; period: string } & Record<string, unknown>;

export function CapexDetailDrawer({
  auth,
  asset,
  canManage,
  canDispose,
  onClose,
  onOpenStatus,
  onOpenDispose,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  asset: CapexAssetDto | null;
  canManage: boolean;
  canDispose: boolean;
  onClose: () => void;
  onOpenStatus: (asset: CapexAssetDto) => void;
  onOpenDispose: (asset: CapexAssetDto) => void;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const [tab, setTab] = useState<"info" | "schedule">("info");
  const [openingProof, setOpeningProof] = useState(false);

  const schedQ = useQuery({
    queryKey: ["finance", "capex-schedule", auth.tenantId, asset?.id],
    queryFn: () => getCapexSchedule(auth, asset!.id),
    enabled: Boolean(auth.token && auth.tenantId && asset && tab === "schedule"),
  });

  async function handleViewProof() {
    if (!asset) return;
    setOpeningProof(true);
    try {
      const res = await getCapexProofUrl(auth, asset.id);
      window.open(res.data.signed_url, "_blank", "noopener,noreferrer");
    } catch (e) {
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal membuka bukti pembelian." });
    } finally {
      setOpeningProof(false);
    }
  }

  const schedRows: SchedRow[] = (schedQ.data?.data ?? []).map((row) => ({
    ...row,
    id: `${row.month_index}`,
    period: `${row.period_year}-${String(row.period_month).padStart(2, "0")}`,
  }));

  const schedCols: CraftTableProps<SchedRow>["columns"] = [
    { key: "month_index", label_id: "#", label_en: "#", align: "right" },
    { key: "period", label_id: "Periode", label_en: "Period" },
    {
      key: "amount",
      label_id: "Susut",
      label_en: "Depreciation",
      align: "right",
      render: (v, r) => (
        <span className="font-mono text-xs tabular-nums">
          {formatIdr(String(v ?? "0"))}{r.is_final_adjustment ? " *" : ""}
        </span>
      ),
    },
    {
      key: "accumulated",
      label_id: "Akumulasi",
      label_en: "Accumulated",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v ?? "0"))}</span>,
    },
    {
      key: "net_book_value",
      label_id: "Nilai Buku",
      label_en: "NBV",
      align: "right",
      render: (v) => <span className="font-mono text-xs tabular-nums">{formatIdr(String(v ?? "0"))}</span>,
    },
    {
      key: "is_posted",
      label_id: "GL",
      label_en: "GL",
      render: (v) => <StatusBadge label={v ? "Posted" : "Rencana"} tone={v ? "success" : "neutral"} />,
    },
  ];

  const stMeta = asset ? capexStatusMeta(asset.status) : null;
  const depMeta = asset ? depreciationStatusMeta(asset.depreciation_status) : null;

  return (
    <DetailDrawer
      open={Boolean(asset)}
      onClose={() => { setTab("info"); onClose(); }}
      maxWidthClass="max-w-2xl"
      title={asset ? asset.name : "Detail Aset CapEx"}
      subtitle={asset ? `${asset.asset_code ?? "Tanpa kode"} · Dibeli ${asset.purchase_date}` : undefined}
      badge={stMeta ? <StatusBadge label={stMeta.label} tone={stMeta.tone} dot /> : null}
      footer={
        <>
          {asset && canManage && asset.status !== "DISPOSED" ? (
            <Link
              href={`/finance/capex/${asset.id}/edit`}
              className="inline-flex min-h-9 items-center rounded-xl bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--primary-fg)]"
            >
              Edit Aset
            </Link>
          ) : null}
          {asset && canManage && asset.status !== "DISPOSED" ? (
            <ActionButton variant="secondary" onClick={() => onOpenStatus(asset)}>
              {asset.status === "ACTIVE" ? "Tandai Perawatan" : "Aktifkan Kembali"}
            </ActionButton>
          ) : null}
          {asset && canDispose && asset.status !== "DISPOSED" ? (
            <ActionButton variant="danger" onClick={() => onOpenDispose(asset)}>
              Pelepasan (Dispose)
            </ActionButton>
          ) : null}
          <ActionButton variant="secondary" onClick={() => { setTab("info"); onClose(); }}>
            Tutup
          </ActionButton>
        </>
      }
    >
      {asset ? (
        <div className="space-y-4">
          <div className="flex gap-2 border-b border-[var(--border)] pb-2">
            {(["info", "schedule"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tab === k ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]"}`}
              >
                {k === "info" ? "Ringkasan & ROI" : "Jadwal Penyusutan"}
              </button>
            ))}
          </div>

          {tab === "info" ? (
            <div className="space-y-4">
              <DetailKeyValueGrid
                items={[
                  { label: "Kode Aset", value: asset.asset_code ?? "—", mono: true },
                  { label: "Kategori", value: asset.category_name ?? "Tanpa kategori" },
                  { label: "Outlet", value: asset.outlet_name ?? "Lintas Outlet / HQ" },
                  { label: "Sumber Kas", value: asset.is_pre_cutover ? "Pra-Cutover (Arsip)" : "Tercatat CAPEX_OUT" },
                  { label: "Nilai Akuisisi", value: formatIdr(asset.acquisition_cost), mono: true },
                  { label: "Nilai Residu (Salvage)", value: formatIdr(asset.salvage_value), mono: true },
                  { label: "Umur Ekonomis", value: asset.useful_life_months ? `${asset.useful_life_months} bulan` : "—", mono: true },
                  { label: "Status Susut", value: depMeta ? depMeta.label : asset.depreciation_status },
                  { label: "Akumulasi Susut GL", value: formatIdr(asset.accumulated_depreciation), mono: true },
                  { label: "Nilai Buku Bersih", value: formatIdr(asset.net_book_value), mono: true },
                  { label: "Bobot Modal Portofolio", value: `${asset.cost_weight_pct}%`, mono: true },
                  { label: "Laba Bersih Dialokasikan", value: formatIdr(asset.accumulated_net_profit), mono: true },
                  { label: "Sisa Balik Modal", value: formatIdr(asset.remaining_to_payback), mono: true },
                  { label: "Progres ROI Proporsional", value: `${asset.payback_progress_pct}%`, mono: true },
                  { label: "Vendor / Pemasok", value: asset.vendor_name ?? "—" },
                  { label: "No. Seri", value: asset.serial_number ?? "—", mono: true },
                  { label: "Garansi Hingga", value: asset.warranty_until ?? "—", mono: true },
                  { label: "Dicatat Oleh", value: asset.created_by_name ?? "Sistem / Seeder" },
                  { label: "Catatan", value: asset.notes ?? "—", fullWidth: true },
                ]}
              />
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs text-[var(--text-muted)]">
                <InfoTooltip
                  title="Rumus Alokasi ROI Proporsional"
                  content="Untuk mencegah double-counting, laba bersih bisnis/outlet dibagi proporsional sesuai bobot biaya akuisisi masing-masing aset aktif terhadap total modal aktif (SUM alokasi = 100% laba bersih)."
                />
                <span>Bebas double-counting: laba bersih dibagi sesuai bobot <strong className="font-mono">{asset.cost_weight_pct}%</strong>.</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {asset.proof_asset_id ? (
                  <ActionButton variant="secondary" disabled={openingProof} onClick={() => void handleViewProof()}>
                    {openingProof ? "Membuka..." : "Lihat Bukti Pembelian"}
                  </ActionButton>
                ) : null}
                {asset.cash_ledger_entry_id ? (
                  <Link href="/finance/ledger" className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold hover:bg-[var(--surface-elevated)]">
                    Buka di Buku Kas <ExternalLink className="h-3 w-3" />
                  </Link>
                ) : null}
              </div>
              {asset.status === "DISPOSED" ? (
                <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs">
                  <p className="font-bold text-[var(--danger-fg)]">Aset Telah Dilepas (DISPOSED)</p>
                  <p className="mt-1 text-[var(--text)]">Alasan: {asset.disposal_reason ?? "—"}</p>
                  <p className="font-mono tabular-nums text-[var(--text-muted)]">
                    Nilai jual/sisa: {formatIdr(asset.disposal_proceeds ?? "0")}
                  </p>
                </div>
              ) : null}
            </div>
          ) : schedQ.isLoading ? (
            <SkeletonBlock className="h-44 w-full" />
          ) : schedQ.isError ? (
            <ErrorState message={schedQ.error.message} onRetry={() => void schedQ.refetch()} />
          ) : (
            <CraftTable<SchedRow>
              tableId={`capex-sched-${asset.id}`}
              tier="enterprise"
              language="id"
              data={schedRows}
              columns={schedCols}
              enableRowDuplicate={false}
              enableAuditDrawer={false}
              emptyMessage="Aset belum memiliki jadwal penyusutan (isi umur ekonomis & residu < harga beli)."
            />
          )}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function CapexStatusModal({
  auth,
  asset,
  onClose,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  asset: CapexAssetDto | null;
  onClose: () => void;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const targetStatus = asset?.status === "ACTIVE" ? "UNDER_MAINTENANCE" : "ACTIVE";
  const mut = useMutation({
    mutationFn: () => changeCapexStatus(auth, asset!.id, { status: targetStatus, reason: reason.trim() || null }),
    onSuccess: () => {
      setReason("");
      onClose();
      onFeedback({ kind: "success", text: `Status aset berhasil diubah menjadi ${capexStatusMeta(targetStatus).label}.` });
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-summary"] });
    },
    onError: (e) => onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mengubah status aset." }),
  });

  if (!asset) return null;
  const onSubmit = (e: FormEvent) => { e.preventDefault(); mut.mutate(); };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
        <h3 className="text-sm font-bold text-[var(--text)]">Ubah Status: {asset.name}</h3>
        <p className="text-xs text-[var(--text-muted)]">
          Status akan diubah dari <strong>{capexStatusMeta(asset.status).label}</strong> ke <strong>{capexStatusMeta(targetStatus).label}</strong>.
        </p>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Catatan / Alasan (opsional)</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mis. Ganti elemen pemanas oven" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-normal" />
        </label>
        <div className="flex justify-end gap-2">
          <ActionButton variant="secondary" onClick={onClose}>Batal</ActionButton>
          <ActionButton type="submit" disabled={mut.isPending}>{mut.isPending ? "Menyimpan..." : "Simpan Status"}</ActionButton>
        </div>
      </form>
    </div>
  );
}

export function CapexDisposeModal({
  auth,
  asset,
  onClose,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  asset: CapexAssetDto | null;
  onClose: () => void;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [proceeds, setProceeds] = useState("0");
  const mut = useMutation({
    mutationFn: () => disposeCapexAsset(auth, asset!.id, { reason: reason.trim(), disposal_proceeds: proceeds.trim() || "0" }),
    onSuccess: () => {
      setReason("");
      setProceeds("0");
      onClose();
      onFeedback({ kind: "success", text: "Aset berhasil dilepas (DISPOSED) dan dikeluarkan dari BEP aktif." });
      void qc.invalidateQueries({ queryKey: ["finance", "capex"] });
      void qc.invalidateQueries({ queryKey: ["finance", "capex-summary"] });
    },
    onError: (e) => onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal melepas aset CapEx." }),
  });

  if (!asset) return null;
  const onSubmit = (e: FormEvent) => { e.preventDefault(); mut.mutate(); };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--danger)]/40 bg-[var(--surface)] p-5 shadow-2xl">
        <h3 className="text-sm font-bold text-[var(--danger-fg)]">Pelepasan Aset (DISPOSED)</h3>
        <p className="text-xs text-[var(--text-muted)]">
          Aset <strong>{asset.name}</strong> akan diarsipkan secara permanen (histori penyusutan tetap aman, tetapi tidak lagi dihitung pada proyeksi BEP &amp; penyusutan mendatang).
        </p>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Nilai Jual / Sisa (Rp)</span>
          <input type="number" min="0" step="1" value={proceeds} onChange={(e) => setProceeds(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums" />
        </label>
        <label className="block space-y-1 text-xs font-semibold">
          <span>Alasan Pelepasan * (min. 5 karakter)</span>
          <textarea required rows={3} minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: Dijual bekas / rusak tidak ekonomis diperbaiki" className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-normal" />
        </label>
        <div className="flex justify-end gap-2">
          <ActionButton variant="secondary" onClick={onClose}>Batal</ActionButton>
          <ActionButton type="submit" variant="danger" disabled={mut.isPending || reason.trim().length < 5}>{mut.isPending ? "Memproses..." : "Konfirmasi Pelepasan"}</ActionButton>
        </div>
      </form>
    </div>
  );
}
