"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton,
  ContextualGuideBanner,
  CraftSelect,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  InfoTooltip,
  Search,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Trash2,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { InventoryLotPickerModal } from "@/components/InventoryLotPickerModal";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useInventoryPermissions } from "@/hooks/useInventoryPermissions";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import type { InventoryLotDto } from "@/lib/f4-api";
import {
  createStockTransfer,
  fetchInventoryRefs,
  getStockTransfer,
  updateStockTransfer,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  compareDecimalStringsSafe,
  formatQty,
  getExpiryState,
  type FeedbackState,
} from "./inventory-labels";

interface DraftTransferLine {
  key: string;
  source_lot_id: string;
  lot_code: string;
  item_name: string;
  base_unit_code: string;
  qty_remaining: string;
  expiry_date: string | null;
  qty_sent: string;
}

function makeLine(seq: number): DraftTransferLine {
  return {
    key: `trf-${seq}`,
    source_lot_id: "",
    lot_code: "",
    item_name: "",
    base_unit_code: "",
    qty_remaining: "0",
    expiry_date: null,
    qty_sent: "",
  };
}

export function TransferCreatePage({
  mode = "create",
  transferId,
}: {
  mode?: "create" | "edit";
  transferId?: string;
} = {}) {
  const isEdit = mode === "edit" && Boolean(transferId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [fromOutletId, setFromOutletId] = useState("");
  const [toOutletId, setToOutletId] = useState("");
  const [notes, setNotes] = useState("");
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftTransferLine[]>([makeLine(1)]);
  const [pickerLineKey, setPickerLineKey] = useState<string | null>(null);
  const [loadedEdit, setLoadedEdit] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => { hydrate(); }, [hydrate]);

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const ready = Boolean(accessToken && activeTenantId);
  const perms = useInventoryPermissions(auth);
  const { todayIso } = useTenantTimezone(auth);

  const isDirty = Boolean(notes.trim() || lines.some((l) => l.source_lot_id || l.qty_sent.trim()));
  useUnsavedChangesGuard(isDirty);
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${lines.length}-${isFullscreen}`,
  );

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: ready && perms.canManageTransfer,
  });

  const detailQuery = useQuery({
    queryKey: ["inventory", "transfer-detail", activeTenantId, transferId],
    queryFn: () => getStockTransfer(transferId!),
    enabled: ready && isEdit && perms.canManageTransfer,
  });

  useEffect(() => {
    const d = detailQuery.data?.data;
    if (!isEdit || !d || loadedEdit) return;
    setFromOutletId(d.from_outlet_id);
    setToOutletId(d.to_outlet_id);
    setNotes(d.notes ?? "");
    setLines(
      d.items.map((it, idx) => ({
        key: `trf-edit-${idx + 1}`,
        source_lot_id: it.source_lot_id,
        lot_code: it.lot_code,
        item_name: it.item_name,
        base_unit_code: it.base_unit_code,
        qty_remaining: it.qty_sent,
        expiry_date: it.expiry_date ?? null,
        qty_sent: it.qty_sent,
      })),
    );
    setLineSeq(d.items.length + 1);
    setLoadedEdit(true);
  }, [isEdit, detailQuery.data, loadedEdit]);

  const duplicateLotIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of lines) {
      if (!l.source_lot_id) continue;
      counts.set(l.source_lot_id, (counts.get(l.source_lot_id) ?? 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, c]) => c > 1).map(([id]) => id));
  }, [lines]);

  const selectedIdsForModal = useMemo(
    () =>
      new Set(
        lines
          .filter((l) => l.key !== pickerLineKey && l.source_lot_id)
          .map((l) => l.source_lot_id),
      ),
    [lines, pickerLineKey],
  );

  const saveMut = useMutation({
    mutationFn: () => {
      const mapped = lines.map((l) => ({
        source_lot_id: l.source_lot_id,
        qty_sent: l.qty_sent.trim(),
      }));
      if (isEdit) {
        return updateStockTransfer(transferId!, { notes: notes.trim() || null, items: mapped });
      }
      return createStockTransfer({
        from_outlet_id: fromOutletId,
        to_outlet_id: toOutletId,
        notes: notes.trim() || null,
        items: mapped,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      router.push("/inventory?tab=transfers");
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan draf transfer.",
      });
    },
  });

  function applyLotToLine(key: string, lot: InventoryLotDto) {
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? {
              ...l,
              source_lot_id: lot.id,
              lot_code: lot.lot_code,
              item_name: lot.item_name,
              base_unit_code: lot.base_unit_code,
              qty_remaining: lot.qty_remaining,
              expiry_date: lot.expiry_date ?? null,
              qty_sent: l.qty_sent || lot.qty_remaining,
            }
          : l,
      ),
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!fromOutletId || !toOutletId || fromOutletId === toOutletId) {
      setFeedback({ kind: "error", text: "Outlet asal dan tujuan wajib dipilih dan tidak boleh sama." });
      return;
    }
    if (duplicateLotIds.size > 0) {
      setFeedback({ kind: "error", text: "Terdapat lot sumber duplikat dalam satu transfer." });
      return;
    }
    for (const [idx, l] of lines.entries()) {
      if (!l.source_lot_id || !l.qty_sent.trim() || compareDecimalStringsSafe(l.qty_sent, "0") <= 0) {
        setFeedback({ kind: "error", text: `Baris ${idx + 1}: lot sumber dan kuantitas kirim > 0 wajib diisi.` });
        return;
      }
      if (!isEdit && compareDecimalStringsSafe(l.qty_sent, l.qty_remaining) > 0) {
        setFeedback({
          kind: "error",
          text: `Baris ${idx + 1}: kuantitas kirim melebihi sisa stok lot (${formatQty(l.qty_remaining, l.base_unit_code)}).`,
        });
        return;
      }
    }
    saveMut.mutate();
  }

  if (!ready) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk membuat transfer stok antar-outlet.
        </p>
      </SurfaceCard>
    );
  }
  if (!perms.isLoading && !perms.canManageTransfer) {
    return (
      <EmptyState
        title="Akses Dibatasi (RBAC)"
        description="Peran akun Anda tidak memiliki izin mengelola transfer antar-outlet (inventory.manage_transfer)."
        actionLabel="Kembali ke Transfer"
        onAction={() => router.push("/inventory?tab=transfers")}
      />
    );
  }
  if (isEdit && detailQuery.isLoading) {
    return <SkeletonBlock className="h-64 w-full" />;
  }
  if (isEdit && detailQuery.isError) {
    return <ErrorState message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} />;
  }
  if (isEdit && detailQuery.data?.data && detailQuery.data.data.status !== "DRAFT") {
    return (
      <EmptyState
        title="Transfer Tidak Dapat Diedit"
        description={`Hanya transfer berstatus Draf yang dapat diubah (status saat ini: ${detailQuery.data.data.status}).`}
        actionLabel="Kembali ke Transfer"
        onAction={() => router.push("/inventory?tab=transfers")}
      />
    );
  }

  const refs = refsQuery.data;
  const fromName = refs?.outlets.find((o) => o.id === fromOutletId)?.name ?? "-";
  const toName = refs?.outlets.find((o) => o.id === toOutletId)?.name ?? "-";
  const shellCls = isFullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "";

  return (
    <div ref={scrollRef} className={shellCls}>
      <form id="transfer-form" onSubmit={handleSubmit} className="space-y-5">
        <CatalogStickyBar
          backHref="/inventory?tab=transfers"
          backLabel="Kembali ke Transfer Antar-Outlet"
          title={isEdit ? `Edit Draf Transfer ${detailQuery.data?.data.transfer_code ?? ""}` : "Buat Transfer Lot Antar-Outlet"}
          subtitle="Lot kedaluwarsa otomatis disaring; biaya satuan dan tanggal kedaluwarsa diwariskan utuh."
          isDirty={isDirty}
          isSaving={saveMut.isPending}
          saveLabel={isEdit ? "Simpan Perubahan Draf" : "Buat Draf Transfer"}
          formId="transfer-form"
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          scrollContainerRef={scrollRef}
        />

        {refsQuery.isError ? (
          <ErrorState message={refsQuery.error.message} onRetry={() => void refsQuery.refetch()} />
        ) : null}
        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div ref={leftRef} className="space-y-5">
            <SurfaceCard className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text)]">Rute &amp; Catatan Pengiriman</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <CraftSelect
                  id="trf-from"
                  label="Outlet Asal"
                  disabled={isEdit}
                  value={fromOutletId}
                  onChange={(v) => {
                    setFromOutletId(v);
                    if (v === toOutletId) setToOutletId("");
                    setLines([makeLine(1)]);
                    setLineSeq(2);
                  }}
                  placeholder="Pilih outlet asal..."
                  options={(refs?.outlets ?? []).map((o) => ({ value: o.id, label: o.name }))}
                />
                <CraftSelect
                  id="trf-to"
                  label="Outlet Tujuan"
                  disabled={isEdit}
                  value={toOutletId}
                  onChange={setToOutletId}
                  placeholder="Pilih outlet tujuan..."
                  options={(refs?.outlets ?? [])
                    .filter((o) => o.id !== fromOutletId)
                    .map((o) => ({ value: o.id, label: o.name }))}
                />
                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="trf-notes" className="block text-xs font-semibold text-[var(--text)]">
                    Catatan Pengiriman (opsional)
                  </label>
                  <textarea
                    id="trf-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mis. Kurir internal sesi pagi, gunakan cooler box"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--text)]">Lot Sumber (Non-Kedaluwarsa)</h2>
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setLines((prev) => [makeLine(lineSeq), ...prev]);
                    setLineSeq((s) => s + 1);
                  }}
                >
                  + Tambah Lot
                </ActionButton>
              </div>
              <div className="space-y-4">
                {lines.map((line, idx) => {
                  const expState = line.source_lot_id ? getExpiryState(line.expiry_date, todayIso) : null;
                  const isDup = Boolean(line.source_lot_id && duplicateLotIds.has(line.source_lot_id));
                  return (
                    <div
                      key={line.key}
                      className={`space-y-3 rounded-xl border p-4 ${
                        isDup ? "border-[var(--danger)] bg-[var(--danger-bg)]/20" : "border-[var(--border)] bg-[var(--surface-elevated)]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                            Baris Lot #{idx + 1}
                          </span>
                          {expState && expState.kind === "soon" ? (
                            <StatusBadge label={`Kedaluwarsa ${expState.label}`} tone="warning" />
                          ) : null}
                          {isDup ? <StatusBadge label="Lot Duplikat" tone="danger" /> : null}
                        </div>
                        {lines.length > 1 ? (
                          <button
                            type="button"
                            aria-label={`Hapus baris ${idx + 1}`}
                            onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <label htmlFor={`${line.key}-lot-btn`} className="block text-xs font-semibold text-[var(--text)]">
                              Lot Sumber
                            </label>
                            <InfoTooltip
                              title="Penyaringan SP-02 Otomatis"
                              content="Hanya lot aktif non-kedaluwarsa milik outlet asal yang tampil pada tabel pilihan."
                            />
                          </div>
                          <button
                            id={`${line.key}-lot-btn`}
                            type="button"
                            onClick={() => setPickerLineKey(line.key)}
                            className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-left transition hover:border-[var(--primary)]/60"
                          >
                            {line.source_lot_id ? (
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-mono text-xs font-bold text-[var(--primary)]">{line.lot_code}</p>
                                <p className="truncate text-[10px] text-[var(--text-muted)]">
                                  {line.item_name} · Sisa {formatQty(line.qty_remaining, line.base_unit_code)}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-[var(--text-muted)]">Pilih lot layak kirim...</span>
                            )}
                            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor={`${line.key}-qty`} className="block text-xs font-semibold text-[var(--text)]">
                            Kuantitas Kirim {line.base_unit_code ? `(${line.base_unit_code})` : ""}
                          </label>
                          <FormattedNumberInput
                            id={`${line.key}-qty`}
                            value={line.qty_sent}
                            onValueChange={(val) =>
                              setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, qty_sent: val } : l)))
                            }
                            allowDecimal
                            required
                            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          </div>

          <aside ref={asideContentRef} style={asideStyle} className={`space-y-4 lg:sticky lg:top-20 lg:self-start ${asideScrollCls}`}>
            <ContextualGuideBanner
              storageKey="transfer-form-guide"
              title="Panduan Transfer Antar-Outlet"
              summary="Pindahkan stok antar cabang dengan mewariskan harga beli asli & tanggal kedaluwarsa (FEFO)."
              compact
              defaultOpen={!lines.some((l) => Boolean(l.source_lot_id))}
              items={[
                { term: "Stok Terpotong Saat Kirim", description: "Draf belum memotong stok hingga tombol Kirim dijalankan." },
                { term: "Batal & Pulihkan", description: "Transfer Dalam Pengiriman dapat dibatalkan agar stok kembali ke lot asal." },
              ]}
            />
            <SurfaceCard className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text)]">Ringkasan Transfer</h2>
              <div className="space-y-2 border-y border-[var(--border)] py-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Asal</span>
                  <span className="truncate font-semibold">{fromName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Tujuan</span>
                  <span className="truncate font-semibold">{toName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Jumlah Baris Lot</span>
                  <span className="font-mono font-semibold tabular-nums">{lines.length}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <ActionButton type="submit" disabled={saveMut.isPending} className="w-full justify-center">
                  {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan Draf" : "Buat Draf Transfer"}
                </ActionButton>
                <Link
                  href="/inventory?tab=transfers"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
                >
                  Batal
                </Link>
              </div>
            </SurfaceCard>
          </aside>
        </div>
      </form>

      <InventoryLotPickerModal
        open={Boolean(pickerLineKey)}
        auth={auth}
        outletId={fromOutletId || undefined}
        excludeExpired
        hideEmpty
        disabledIds={selectedIdsForModal}
        todayIso={todayIso}
        title="Pilih Lot Sumber Non-Kedaluwarsa"
        onClose={() => setPickerLineKey(null)}
        onSelect={(lot) => {
          if (pickerLineKey) applyLotToLine(pickerLineKey, lot);
        }}
      />
    </div>
  );
}
