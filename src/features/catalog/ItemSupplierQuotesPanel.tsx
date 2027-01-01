"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  AlertTriangle,
  CheckCircle2,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  FeedbackBanner,
  Plus,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listMasterRecords } from "@/lib/masters-api";
import {
  computePackUnitCostPreview,
  formatCleanDecimal,
  formatRpRounded,
  formatUnitCostRp,
  SUBSTITUTION_TIER_META,
} from "@/lib/number-format";
import {
  createSupplierItemPrice,
  deleteSupplierItemPrice,
  getItemPriceIntelligence,
  type SupplierItemPriceDto,
} from "@/lib/product-studio-api";
import { sanitizeDecimalInput, sanitizeIntInput, zeroSelectInputProps } from "@/features/plans/plan-helpers";

interface ItemSupplierQuotesPanelProps {
  itemId: string;
  auth: TenantAuthOptions;
  defaultPackSize: string;
  preferredSupplierId: string;
  canManageCatalog?: boolean;
  onSetPreferredSupplier: (supplierId: string, quote: SupplierItemPriceDto) => void;
  onUseAsReference: (quote: SupplierItemPriceDto) => void;
}

const INPUT_CLS =
  "min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none";

export function ItemSupplierQuotesPanel({
  itemId,
  auth,
  defaultPackSize,
  preferredSupplierId,
  canManageCatalog = true,
  onSetPreferredSupplier,
  onUseAsReference,
}: ItemSupplierQuotesPanelProps) {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [supId, setSupId] = useState("");
  const [packSize, setPackSize] = useState(defaultPackSize || "1000");
  const [packPrice, setPackPrice] = useState("");
  const [moq, setMoq] = useState("");
  const [leadDays, setLeadDays] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SupplierItemPriceDto | null>(null);
  const [expiredPrefTarget, setExpiredPrefTarget] = useState<SupplierItemPriceDto | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const intelQ = useQuery({
    queryKey: ["tenant", "price-intel", auth.tenantId, itemId, "item-edit"],
    queryFn: () => getItemPriceIntelligence(auth, itemId, 180),
    enabled: Boolean(auth.token && auth.tenantId && itemId),
  });

  const suppliersQ = useQuery({
    queryKey: ["tenant", "masters", auth.tenantId, "suppliers", "all"],
    queryFn: () => listMasterRecords(auth, "suppliers", { page: 1, perPage: 100 }),
    enabled: showAdd && Boolean(auth.token && auth.tenantId),
  });

  const addMut = useMutation({
    mutationFn: () => {
      if (!supId) throw new Error("Pilih pemasok terlebih dahulu.");
      if (!packPrice.trim() || Number(packPrice) < 0) throw new Error("Harga kemasan wajib valid.");
      if (!packSize.trim() || Number(packSize) <= 0) throw new Error("Isi kemasan wajib > 0.");
      return createSupplierItemPrice(auth, {
        supplier_id: supId,
        inventory_item_id: itemId,
        pack_size_base_qty: packSize.trim(),
        pack_price: packPrice.trim(),
        moq_pack_qty: moq.trim() || undefined,
        lead_time_days: leadDays.trim() ? Number(leadDays) : undefined,
        expires_at: expiresAt.trim() || undefined,
        is_active: true,
      });
    },
    onSuccess: () => {
      setShowAdd(false);
      setSupId("");
      setPackPrice("");
      setMoq("");
      setLeadDays("");
      setExpiresAt("");
      setMsg({ kind: "success", text: "Penawaran pemasok berhasil ditambahkan." });
      void qc.invalidateQueries({ queryKey: ["tenant", "price-intel"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "supplier-item-prices"] });
    },
    onError: (err) => setMsg({ kind: "error", text: err instanceof Error ? err.message : "Gagal menyimpan penawaran." }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteSupplierItemPrice(auth, id),
    onSuccess: () => {
      setDeleteTarget(null);
      setMsg({ kind: "success", text: "Penawaran pemasok dihapus." });
      void qc.invalidateQueries({ queryKey: ["tenant", "price-intel"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "supplier-item-prices"] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Gagal menghapus penawaran." });
    },
  });

  if (intelQ.isLoading) return <SkeletonBlock className="h-36 w-full rounded-2xl" />;
  if (intelQ.isError) return <ErrorState message={intelQ.error.message} onRetry={() => void intelQ.refetch()} />;
  const d = intelQ.data?.data;
  if (!d) return null;

  const unit = d.base_unit_code;
  const preview = computePackUnitCostPreview(packPrice, packSize);

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">
            4. Daftar Harga Pemasok &amp; Alternatif Substitusi
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Satu bahan boleh memiliki banyak penawaran pemasok dengan ukuran kemasan dan MOQ berbeda.
          </p>
        </div>
        {canManageCatalog ? (
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => {
              setPackSize(defaultPackSize && Number(defaultPackSize) > 0 ? defaultPackSize : "1000");
              setShowAdd((p) => !p);
            }}
            className="min-h-8 gap-1 px-3 text-[11px]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Penawaran Supplier
          </ActionButton>
        ) : null}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs">
          <p className="text-[var(--text-muted)]">Harga Patokan Aktif</p>
          <p className="mt-1 font-mono font-bold tabular-nums">{formatUnitCostRp(d.reference_unit_cost)}/{unit}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs">
          <p className="text-[var(--text-muted)]">Histori PO ({d.po_history.lookback_days} hr)</p>
          <p className="mt-1 font-mono font-bold tabular-nums">
            {d.po_history.latest_po_unit_cost ? `${formatUnitCostRp(d.po_history.latest_po_unit_cost)}/${unit}` : "Belum ada PO"}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs">
          <p className="text-[var(--text-muted)]">Penawaran Supplier</p>
          <p className="mt-1 font-mono font-bold tabular-nums">{d.supplier_quotes.length} quote</p>
        </div>
      </div>

      <FeedbackBanner feedback={msg} onDismiss={() => setMsg(null)} />

      {showAdd && canManageCatalog ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setMsg(null);
            addMut.mutate();
          }}
          className="space-y-3 rounded-xl border border-[var(--primary)]/35 bg-[var(--surface-elevated)]/35 p-3.5"
        >
          {suppliersQ.isError ? <ErrorState message={suppliersQ.error.message} onRetry={() => void suppliersQ.refetch()} /> : null}
          <CraftSelect
            label="Pemasok"
            value={supId}
            onChange={setSupId}
            placeholder="Pilih pemasok..."
            options={(suppliersQ.data?.data ?? []).map((s) => ({
              value: s.id,
              label: String(s.name),
            }))}
          />
          <div className="grid gap-2.5 sm:grid-cols-4">
            <label className="space-y-1 text-[11px] font-semibold">
              <span>Isi Kemasan ({unit})</span>
              <input inputMode="decimal" value={packSize} {...zeroSelectInputProps} onChange={(e) => setPackSize(sanitizeDecimalInput(e.target.value))} className={INPUT_CLS} />
            </label>
            <label className="space-y-1 text-[11px] font-semibold">
              <span>Harga Kemasan (Rp)</span>
              <input inputMode="decimal" value={packPrice} {...zeroSelectInputProps} onChange={(e) => setPackPrice(sanitizeDecimalInput(e.target.value))} placeholder="Mis. 76000" className={INPUT_CLS} />
            </label>
            <label className="space-y-1 text-[11px] font-semibold">
              <span>MOQ (pack)</span>
              <input inputMode="decimal" value={moq} {...zeroSelectInputProps} onChange={(e) => setMoq(sanitizeDecimalInput(e.target.value))} placeholder="Opsional" className={INPUT_CLS} />
            </label>
            <label className="space-y-1 text-[11px] font-semibold">
              <span>Lead Time (hari)</span>
              <input inputMode="numeric" value={leadDays} {...zeroSelectInputProps} onChange={(e) => setLeadDays(sanitizeIntInput(e.target.value))} placeholder="Opsional" className={INPUT_CLS} />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="shrink-0">Berlaku s.d.</span>
              <CraftDateInput
                ariaLabel="Tanggal kedaluwarsa penawaran"
                value={expiresAt}
                onChange={setExpiresAt}
                allowClear
                size="sm"
                placeholder="Tanpa batas"
                className="w-44"
              />
            </div>
            <span className="font-mono font-bold text-[var(--primary)] tabular-nums">
              {preview !== null ? `${formatUnitCostRp(preview)} / ${unit}` : `Rp - / ${unit}`}
            </span>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="min-h-8 rounded-lg border border-[var(--border)] px-3 text-[11px] font-semibold">Batal</button>
            <ActionButton type="submit" disabled={addMut.isPending} className="min-h-8 px-3 text-[11px]">
              {addMut.isPending ? "Menyimpan..." : "Simpan Penawaran"}
            </ActionButton>
          </div>
        </form>
      ) : null}

      {d.supplier_quotes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-xs text-[var(--text-muted)]">
          Belum ada penawaran supplier tercatat. Gunakan tombol <strong>+ Tambah Penawaran Supplier</strong> atau isi kalkulator kemasan di Bagian 2.
        </p>
      ) : (
        <div className="space-y-2">
          {d.supplier_quotes.map((q) => {
            const isPref = preferredSupplierId === q.supplier_id;
            return (
              <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/20 p-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[var(--text)]">{q.supplier_name}</span>
                    {isPref ? <StatusBadge label="Pemasok Utama" tone="info" dot /> : null}
                    {q.moq_pack_qty ? <StatusBadge label={`MOQ ${formatCleanDecimal(q.moq_pack_qty)} pack`} tone="warning" /> : null}
                    {q.is_expired ? <StatusBadge label="Kedaluwarsa" tone="danger" /> : null}
                  </div>
                  <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatRpRounded(q.pack_price)} / {formatCleanDecimal(q.pack_size_base_qty)} {q.base_unit_code} →{" "}
                    <strong className="text-[var(--text)]">{formatUnitCostRp(q.unit_price_base)}/{q.base_unit_code}</strong>
                    {q.lead_time_days != null ? ` · Lead ${q.lead_time_days} hr` : ""}
                  </p>
                </div>
                {canManageCatalog ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUseAsReference(q)}
                      className="inline-flex min-h-7 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[10.5px] font-semibold hover:bg-[var(--surface-elevated)]"
                    >
                      Pakai ke Kalkulator
                    </button>
                    {!isPref ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (q.is_expired) setExpiredPrefTarget(q);
                          else onSetPreferredSupplier(q.supplier_id, q);
                        }}
                        className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-2.5 text-[10.5px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Jadikan Utama
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(q)}
                      aria-label="Hapus penawaran"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--danger)]/35 bg-[var(--danger-bg)]/40 text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {d.effective_substitution_group_name ? (
        <div className="space-y-2 border-t border-[var(--border)]/60 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[var(--text)]">
              Alternatif Grup Default: {d.effective_substitution_group_name}
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">{d.group_member_count} bahan di grup</span>
          </div>
          {d.group_member_count <= 1 ? (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--warning-fg)]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Grup ini baru berisi 1 bahan — belum ada alternatif pembanding.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {d.substitution_alternatives.map((alt) => (
                <div key={alt.inventory_item_id} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/25 px-2.5 py-1 text-[11px]">
                  <span className="font-semibold text-[var(--text)]">{alt.name}</span>
                  <StatusBadge label={SUBSTITUTION_TIER_META[alt.quality_tier]?.label ?? alt.quality_tier} tone={SUBSTITUTION_TIER_META[alt.quality_tier]?.tone ?? "neutral"} />
                  <span className="font-mono text-[var(--text-muted)] tabular-nums">
                    {formatUnitCostRp(alt.best_supplier_quote_cost ?? alt.normalized_reference_cost)}/{unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(expiredPrefTarget)}
        title="Penawaran Sudah Kedaluwarsa"
        description={expiredPrefTarget ? `Penawaran dari ${expiredPrefTarget.supplier_name} telah melewati batas berlaku (${expiredPrefTarget.expires_at ?? "-"}). Tetap jadikan Pemasok Utama?` : ""}
        confirmLabel="Tetap Jadikan Utama"
        onCancel={() => setExpiredPrefTarget(null)}
        onConfirm={() => {
          if (expiredPrefTarget) onSetPreferredSupplier(expiredPrefTarget.supplier_id, expiredPrefTarget);
          setExpiredPrefTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Penawaran Supplier?"
        description={deleteTarget ? `Penawaran dari ${deleteTarget.supplier_name} akan dinonaktifkan/dihapus.` : ""}
        confirmLabel={delMut.isPending ? "Menghapus..." : "Hapus"}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) delMut.mutate(deleteTarget.id);
        }}
      />
    </SurfaceCard>
  );
}
