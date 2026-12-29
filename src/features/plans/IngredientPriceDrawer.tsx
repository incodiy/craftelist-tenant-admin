"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ActionButton,
  AlertTriangle,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  Plus,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listMasterRecords } from "@/lib/masters-api";
import {
  formatCleanDecimal,
  formatRpRounded,
  formatUnitCostRp,
  SUBSTITUTION_TIER_META,
} from "@/lib/number-format";
import {
  createSupplierItemPrice,
  getItemPriceIntelligence,
  type SupplierItemPriceDto,
} from "@/lib/product-studio-api";
import { formatRp, NUM_INPUT_CLS, TEXT_INPUT_CLS } from "./plan-helpers";
import {
  QuickSupplierCreateModal,
  QuickUnitConversionModal,
} from "./QuickMasterCreateModals";

interface IngredientPriceDrawerProps {
  open: boolean;
  itemId: string | null;
  substitutionGroupId?: string | null;
  disableSubstitution?: boolean;
  batchQty?: string | null;
  auth: TenantAuthOptions;
  onClose: () => void;
  onSelectQuote: (quote: SupplierItemPriceDto) => void;
  onSwapItem: (newItemId: string, bestQuoteId?: string | null) => void;
  onUseReference: () => void;
}

export function IngredientPriceDrawer({
  open,
  itemId,
  substitutionGroupId,
  disableSubstitution = false,
  batchQty,
  auth,
  onClose,
  onSelectQuote,
  onSwapItem,
  onUseReference,
}: IngredientPriceDrawerProps) {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [supQuickOpen, setSupQuickOpen] = useState(false);
  const [convQuickOpen, setConvQuickOpen] = useState(false);
  const [supId, setSupId] = useState("");
  const [packSize, setPackSize] = useState("1000");
  const [packPrice, setPackPrice] = useState("");
  const [moq, setMoq] = useState("");
  const [leadDays, setLeadDays] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  const intelQ = useQuery({
    queryKey: [
      "tenant",
      "price-intel",
      auth.tenantId,
      itemId,
      substitutionGroupId ?? "",
      disableSubstitution ? "disabled" : "active",
      batchQty ?? "",
    ],
    queryFn: () =>
      getItemPriceIntelligence(auth, itemId!, 180, {
        substitutionGroupId,
        disableSubstitution,
        batchQty,
      }),
    enabled: open && Boolean(itemId && auth.token && auth.tenantId),
  });

  const suppliersQ = useQuery({
    queryKey: ["tenant", "masters", auth.tenantId, "suppliers", "all"],
    queryFn: () => listMasterRecords(auth, "suppliers", { page: 1, perPage: 100 }),
    enabled: open && showAdd && Boolean(auth.token && auth.tenantId),
  });

  const addQuoteMut = useMutation({
    mutationFn: () => {
      if (!supId) throw new Error("Pilih pemasok terlebih dahulu.");
      if (!packPrice.trim() || Number(packPrice) < 0) throw new Error("Harga kemasan wajib valid.");
      if (!packSize.trim() || Number(packSize) <= 0) throw new Error("Ukuran kemasan wajib > 0.");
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
    onSuccess: (res) => {
      setShowAdd(false);
      setPackPrice("");
      setMoq("");
      setLeadDays("");
      setExpiresAt("");
      setFormErr(null);
      void qc.invalidateQueries({ queryKey: ["tenant", "price-intel"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "supplier-item-prices"] });
      if (res?.data) {
        onSelectQuote(res.data);
      }
    },
    onError: (err) => {
      setFormErr(err instanceof Error ? err.message : "Gagal menyimpan penawaran.");
    },
  });

  const intel = intelQ.data?.data;

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      title={intel ? `Intelijen Harga: ${intel.name}` : "Intelijen Harga 3-Lapis"}
      subtitle={intel ? `${intel.sku_code} · Satuan dasar: ${intel.base_unit_code}` : "Bandingkan referensi, histori PO 180 hari, dan penawaran supplier"}
    >
      {intelQ.isLoading ? <SkeletonBlock className="h-72 w-full rounded-xl" /> : null}
      {intelQ.isError ? (
        <ErrorState message={intelQ.error.message} onRetry={() => void intelQ.refetch()} />
      ) : null}

      {intel ? (
        <div className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
              <p className="text-[11px] text-[var(--text-muted)]">Lapis 1: Harga Referensi</p>
              <p className="mt-1 font-mono text-base font-bold tabular-nums text-[var(--text)]">
                {formatRp(intel.reference_unit_cost)}
                <span className="text-[10px] font-normal text-[var(--text-muted)]"> / {intel.base_unit_code}</span>
              </p>
              <button
                type="button"
                onClick={() => { onUseReference(); onClose(); }}
                className="mt-2 text-[11px] font-semibold text-[var(--primary)] hover:underline"
              >
                Gunakan harga referensi
              </button>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 text-xs">
              <p className="text-[11px] text-[var(--text-muted)]">Lapis 2: Histori PO ({intel.po_history.lookback_days} hr)</p>
              {intel.po_history.po_sample_count > 0 ? (
                <div className="mt-1 space-y-0.5 font-mono tabular-nums">
                  <p className="text-sm font-bold text-[var(--text)]">
                    Terakhir: {formatRp(intel.po_history.latest_po_unit_cost)}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Min {formatRp(intel.po_history.min_po_unit_cost)} · Max {formatRp(intel.po_history.max_po_unit_cost)} ({intel.po_history.po_sample_count}× PO)
                  </p>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">Belum ada histori PO dalam periode ini.</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                Lapis 3: Penawaran Supplier ({intel.supplier_quotes.length})
              </h3>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => setShowAdd((p) => !p)}
                className="min-h-8 gap-1 px-2.5 text-[11px]"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Catat Penawaran Baru
              </ActionButton>
            </div>

            {showAdd ? (
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  setFormErr(null);
                  addQuoteMut.mutate();
                }}
                className="space-y-2.5 rounded-xl border border-[var(--primary)]/35 bg-[var(--surface-elevated)]/50 p-3"
              >
                {suppliersQ.isError ? (
                  <ErrorState message={suppliersQ.error.message} onRetry={() => void suppliersQ.refetch()} />
                ) : null}
                {formErr ? (
                  <p className="text-xs font-medium text-[var(--danger-fg)]">{formErr}</p>
                ) : null}
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <CraftSelect
                      value={supId}
                      onChange={setSupId}
                      placeholder="Pilih pemasok..."
                      options={(suppliersQ.data?.data ?? []).map((s) => ({
                        value: s.id,
                        label: String(s.name),
                      }))}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSupQuickOpen(true)}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-2.5 text-[11px] font-semibold text-[var(--primary)]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Pemasok
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] font-semibold">
                    <span>Isi Kemasan ({intel.base_unit_code})</span>
                    <input value={packSize} onChange={(e) => setPackSize(e.target.value)} className={NUM_INPUT_CLS} />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold">
                    <span>Harga Kemasan (Rp)</span>
                    <input value={packPrice} onChange={(e) => setPackPrice(e.target.value)} placeholder="mis. 150000" className={NUM_INPUT_CLS} />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold">
                    <span>MOQ (pack, opsional)</span>
                    <input value={moq} onChange={(e) => setMoq(e.target.value)} className={NUM_INPUT_CLS} />
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold">
                    <span>Lead Time (hari)</span>
                    <input type="number" min={0} value={leadDays} onChange={(e) => setLeadDays(e.target.value)} className={NUM_INPUT_CLS} />
                  </label>
                </div>
                <label className="block space-y-1 text-[11px] font-semibold">
                  <span>Berlaku s.d. (opsional)</span>
                  <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={TEXT_INPUT_CLS} />
                </label>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowAdd(false)} className="h-8 rounded-lg border border-[var(--border)] px-3 text-[11px] font-semibold">
                    Batal
                  </button>
                  <ActionButton type="submit" disabled={addQuoteMut.isPending} className="h-8 px-3 text-[11px]">
                    {addQuoteMut.isPending ? "Menyimpan..." : "Simpan & Pakai"}
                  </ActionButton>
                </div>
              </form>
            ) : null}

            {intel.supplier_quotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-xs text-[var(--text-muted)]">
                Belum ada penawaran supplier tercatat untuk bahan ini.
              </p>
            ) : (
              <div className="space-y-2">
                {intel.supplier_quotes.map((q) => {
                  const usable = q.is_active && !q.is_expired;
                  return (
                    <div
                      key={q.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[var(--text)]">{q.supplier_name}</span>
                          {!q.is_active ? <StatusBadge label="Nonaktif" tone="neutral" /> : null}
                          {q.is_expired ? <StatusBadge label="Kedaluwarsa" tone="danger" /> : null}
                          {q.moq_pack_qty ? <StatusBadge label={`MOQ ${q.moq_pack_qty}`} tone="warning" /> : null}
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          {formatRpRounded(q.pack_price)} / {formatCleanDecimal(q.pack_size_base_qty)} {q.base_unit_code} →{" "}
                          <strong className="text-[var(--text)]">{formatUnitCostRp(q.unit_price_base)}/{q.base_unit_code}</strong>
                        </p>
                      </div>
                      <ActionButton
                        type="button"
                        variant="secondary"
                        disabled={!usable}
                        onClick={() => { onSelectQuote(q); onClose(); }}
                        className="min-h-8 px-3 text-[11px]"
                      >
                        Pakai Harga Ini
                      </ActionButton>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {intel.disable_substitution ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs text-[var(--text-muted)]">
              Baris ini dikunci <strong>Tanpa Substitusi</strong> — daftar bahan pengganti disembunyikan agar sesuai simulasi Canvas kanan.
            </div>
          ) : intel.effective_substitution_group_name ? (
            <div className="space-y-2 border-t border-[var(--border)] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
                  Alternatif Grup {intel.effective_substitution_group_name}
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">{intel.group_member_count} bahan</span>
              </div>
              {intel.group_member_count <= 1 ? (
                <div className="flex items-center gap-1.5 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/45 p-2.5 text-[11px] text-[var(--warning-fg)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Grup ini baru berisi 1 bahan — belum ada alternatif pembanding.
                </div>
              ) : (
                <div className="space-y-2">
                  {intel.substitution_alternatives.map((alt) => (
                    <div
                      key={alt.inventory_item_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[var(--text)]">{alt.name}</span>
                          <StatusBadge
                            label={SUBSTITUTION_TIER_META[alt.quality_tier]?.label ?? alt.quality_tier}
                            tone={SUBSTITUTION_TIER_META[alt.quality_tier]?.tone ?? "neutral"}
                          />
                          {Number(alt.substitution_ratio) !== 1 ? (
                            <span className="rounded bg-[var(--primary)]/12 px-1 font-mono text-[10px] text-[var(--primary)]">
                              ×{formatCleanDecimal(alt.substitution_ratio)}
                            </span>
                          ) : null}
                          {alt.best_moq_exceeds_batch ? (
                            <StatusBadge label={`MOQ ${formatCleanDecimal(alt.best_moq_pack_qty)} > Batch`} tone="warning" />
                          ) : null}
                        </div>
                        <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          Ref setara: {formatUnitCostRp(alt.normalized_reference_cost)}/{intel.base_unit_code}
                          {alt.best_supplier_quote_cost
                            ? ` · Termurah: ${formatUnitCostRp(alt.best_supplier_quote_cost)} (${alt.best_supplier_name})`
                            : ""}
                        </p>
                        {alt.compatibility_note ? (
                          <p className="text-[10.5px] text-[var(--text-muted)]">{alt.compatibility_note}</p>
                        ) : null}
                      </div>
                      <ActionButton
                        type="button"
                        variant="secondary"
                        onClick={() => { onSwapItem(alt.inventory_item_id, alt.best_quote_id); onClose(); }}
                        className="min-h-8 px-3 text-[11px]"
                      >
                        Ganti Bahan
                      </ActionButton>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {intel.skipped_candidate_warnings.length > 0 ? (
            <div className="space-y-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-bg)]/45 p-3 text-[11px] text-[var(--warning-fg)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold">Alternatif dilewati (konversi satuan belum diatur):</p>
                <button
                  type="button"
                  onClick={() => setConvQuickOpen(true)}
                  className="rounded-lg bg-[var(--surface)] px-2 py-1 text-[10.5px] font-bold text-[var(--text)] shadow-sm"
                >
                  + Atur Konversi
                </button>
              </div>
              <ul className="list-disc pl-4">
                {intel.skipped_candidate_warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
      <QuickSupplierCreateModal open={supQuickOpen} auth={auth} onClose={() => setSupQuickOpen(false)} onCreated={(id) => setSupId(id)} />
      <QuickUnitConversionModal open={convQuickOpen} auth={auth} onClose={() => setConvQuickOpen(false)} />
    </DetailDrawer>
  );
}
