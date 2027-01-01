"use client";

import dynamic from "next/dynamic";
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
  QrCode,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CatalogStickyBar } from "@/components/CatalogStickyBar";
import { InventoryLotPickerModal } from "@/components/InventoryLotPickerModal";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useInventoryPermissions } from "@/hooks/useInventoryPermissions";
import { useSyncedSidebarHeight } from "@/hooks/useSyncedSidebarHeight";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { listInventoryLots, type InventoryLotDto } from "@/lib/f4-api";
import {
  createStockOpname,
  fetchInventoryRefs,
  getStockOpname,
  updateStockOpname,
} from "@/lib/f6a-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { compareDecimalStringsSafe, type FeedbackState } from "./inventory-labels";
import {
  getOpnameLineVariance,
  OpnameLineCard,
  type DraftOpnameLine,
} from "./OpnameLineCard";

const CraftBarcodeScannerModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftBarcodeScannerModal),
  { ssr: false },
);

function makeLine(seq: number): DraftOpnameLine {
  return {
    key: `opn-${seq}`,
    inventory_lot_id: "",
    lot_code: "",
    item_name: "",
    base_unit_code: "",
    system_qty: "0",
    counted_qty: "",
    waste_reason_id: "",
  };
}

export function OpnameCreatePage({
  mode = "create",
  opnameId,
}: {
  mode?: "create" | "edit";
  opnameId?: string;
} = {}) {
  const isEdit = mode === "edit" && Boolean(opnameId);
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const [outletId, setOutletId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [notes, setNotes] = useState("");
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftOpnameLine[]>([makeLine(1)]);
  const [pickerLineKey, setPickerLineKey] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [loadedEdit, setLoadedEdit] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => { hydrate(); }, [hydrate]);

  const auth = { token: accessToken ?? "", tenantId: activeTenantId ?? "" };
  const ready = Boolean(accessToken && activeTenantId);
  const perms = useInventoryPermissions(auth);
  const { todayIso } = useTenantTimezone(auth);

  const isDirty = Boolean(notes.trim() || lines.some((l) => l.inventory_lot_id || l.counted_qty.trim()));
  useUnsavedChangesGuard(isDirty);
  const { leftRef, asideContentRef, asideStyle, asideScrollCls } = useSyncedSidebarHeight(
    `${lines.length}-${isFullscreen}`,
  );

  const refsQuery = useQuery({
    queryKey: ["inventory", "refs", activeTenantId],
    queryFn: fetchInventoryRefs,
    enabled: ready && perms.canManageOpname,
  });

  const detailQuery = useQuery({
    queryKey: ["inventory", "opname-detail", activeTenantId, opnameId],
    queryFn: () => getStockOpname(opnameId!),
    enabled: ready && isEdit && perms.canManageOpname,
  });

  useEffect(() => {
    const d = detailQuery.data?.data;
    if (!isEdit || !d || loadedEdit) return;
    setOutletId(d.outlet_id);
    setWarehouseId(d.warehouse_id);
    setNotes(d.notes ?? "");
    setLines(
      d.lines.map((ln, idx) => ({
        key: `opn-edit-${idx + 1}`,
        inventory_lot_id: ln.inventory_lot_id,
        lot_code: ln.lot_code,
        item_name: ln.item_name,
        base_unit_code: ln.base_unit_code,
        system_qty: ln.system_qty,
        counted_qty: ln.counted_qty,
        waste_reason_id: ln.waste_reason_id ?? "",
      })),
    );
    setLineSeq(d.lines.length + 1);
    setLoadedEdit(true);
  }, [isEdit, detailQuery.data, loadedEdit]);

  const refs = refsQuery.data;
  const filteredWarehouses = (refs?.warehouses ?? []).filter(
    (w) => !outletId || w.outlet_id === outletId,
  );
  const duplicateLotIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of lines) {
      if (!l.inventory_lot_id) continue;
      counts.set(l.inventory_lot_id, (counts.get(l.inventory_lot_id) ?? 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, c]) => c > 1).map(([id]) => id));
  }, [lines]);

  const selectedIdsForModal = useMemo(
    () =>
      new Set(
        lines.filter((l) => l.key !== pickerLineKey && l.inventory_lot_id).map((l) => l.inventory_lot_id),
      ),
    [lines, pickerLineKey],
  );

  const saveMut = useMutation({
    mutationFn: () => {
      const mappedLines = lines.map((l) => ({
        inventory_lot_id: l.inventory_lot_id,
        counted_qty: l.counted_qty.trim(),
        waste_reason_id: l.waste_reason_id || null,
      }));
      if (isEdit) {
        return updateStockOpname(opnameId!, { notes: notes.trim() || null, lines: mappedLines });
      }
      return createStockOpname({
        outlet_id: outletId,
        warehouse_id: warehouseId,
        notes: notes.trim() || null,
        lines: mappedLines,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["inventory"] });
      router.push("/inventory?tab=opnames");
    },
    onError: (err) =>
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan sesi stock opname.",
      }),
  });

  function applyLotToLine(key: string, lot: InventoryLotDto) {
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? {
              ...l,
              inventory_lot_id: lot.id,
              lot_code: lot.lot_code,
              item_name: lot.item_name,
              base_unit_code: lot.base_unit_code,
              system_qty: lot.qty_remaining,
              counted_qty: l.counted_qty || lot.qty_remaining,
            }
          : l,
      ),
    );
  }

  async function handleBarcodeScan(code: string) {
    setScannerOpen(false);
    const trimmed = code.trim();
    if (!trimmed) return;
    try {
      const res = await listInventoryLots(auth, {
        outletId: outletId || undefined,
        warehouseId: warehouseId || undefined,
        search: trimmed,
        perPage: 10,
      });
      const hit = res.data.find((l) => l.lot_code.toLowerCase() === trimmed.toLowerCase()) ?? res.data[0];
      if (!hit) {
        setFeedback({ kind: "error", text: `Lot/SKU "${trimmed}" tidak ditemukan di gudang ini.` });
        return;
      }
      if (lines.some((l) => l.inventory_lot_id === hit.id)) {
        setFeedback({ kind: "error", text: `Lot ${hit.lot_code} sudah ada di daftar hitung.` });
        return;
      }
      const empty = lines.find((l) => !l.inventory_lot_id);
      if (empty) applyLotToLine(empty.key, hit);
      else {
        const nextKey = `opn-${lineSeq}`;
        setLineSeq((s) => s + 1);
        setLines((prev) => [
          {
            key: nextKey,
            inventory_lot_id: hit.id,
            lot_code: hit.lot_code,
            item_name: hit.item_name,
            base_unit_code: hit.base_unit_code,
            system_qty: hit.qty_remaining,
            counted_qty: hit.qty_remaining,
            waste_reason_id: "",
          },
          ...prev,
        ]);
      }
      setFeedback({ kind: "success", text: `Lot ${hit.lot_code} ditambahkan dari pemindai.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mencari lot hasil pindai.",
      });
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!outletId || !warehouseId) return setFeedback({ kind: "error", text: "Outlet dan gudang wajib dipilih." });
    if (duplicateLotIds.size > 0) return setFeedback({ kind: "error", text: "Terdapat lot duplikat dalam sesi opname ini." });
    for (const [idx, l] of lines.entries()) {
      if (!l.inventory_lot_id || l.counted_qty.trim() === "") {
        return setFeedback({ kind: "error", text: `Baris ${idx + 1}: lot dan kuantitas fisik wajib diisi.` });
      }
      if (compareDecimalStringsSafe(l.counted_qty, "0") < 0) {
        return setFeedback({ kind: "error", text: `Baris ${idx + 1}: kuantitas fisik tidak boleh negatif.` });
      }
      const v = getOpnameLineVariance(l);
      if (v !== null && compareDecimalStringsSafe(v, "0") < 0 && !l.waste_reason_id) {
        return setFeedback({ kind: "error", text: `Baris ${idx + 1}: selisih kurang wajib memilih alasan waste.` });
      }
    }
    saveMut.mutate();
  }

  if (!ready) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan <Link href="/login" className="font-semibold text-[var(--primary)] underline">masuk terlebih dahulu</Link> untuk mengelola stock opname.
        </p>
      </SurfaceCard>
    );
  }
  if (!perms.isLoading && !perms.canManageOpname) {
    return (
      <EmptyState
        title="Akses Dibatasi (RBAC)"
        description="Peran akun Anda tidak memiliki izin mengelola stock opname (inventory.manage_opname)."
        actionLabel="Kembali ke Opname"
        onAction={() => router.push("/inventory?tab=opnames")}
      />
    );
  }
  if (isEdit && detailQuery.isLoading) return <SkeletonBlock className="h-64 w-full" />;
  if (isEdit && detailQuery.isError) return <ErrorState message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} />;
  if (isEdit && detailQuery.data?.data && detailQuery.data.data.status !== "DRAFT") {
    return (
      <EmptyState
        title="Sesi Opname Tidak Dapat Diedit"
        description={`Hanya sesi berstatus Draf yang dapat diubah (status saat ini: ${detailQuery.data.data.status}).`}
        actionLabel="Kembali ke Stock Opname"
        onAction={() => router.push("/inventory?tab=opnames")}
      />
    );
  }

  const shortageCount = lines.filter((l) => {
    const v = getOpnameLineVariance(l);
    return v !== null && compareDecimalStringsSafe(v, "0") < 0;
  }).length;
  const surplusCount = lines.filter((l) => {
    const v = getOpnameLineVariance(l);
    return v !== null && compareDecimalStringsSafe(v, "0") > 0;
  }).length;
  const shellCls = isFullscreen ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "";

  return (
    <div ref={scrollRef} className={shellCls}>
      <form id="opname-form" onSubmit={handleSubmit} className="space-y-5">
        <CatalogStickyBar
          backHref="/inventory?tab=opnames"
          backLabel="Kembali ke Stock Opname"
          title={isEdit ? `Edit Draf Opname ${detailQuery.data?.data.opname_code ?? ""}` : "Buat Sesi Stock Opname Baru"}
          subtitle="Simpan hitungan fisik sebagai draf sebelum penyesuaian lot diposting oleh Owner atau Admin Outlet."
          isDirty={isDirty}
          isSaving={saveMut.isPending}
          saveLabel={isEdit ? "Simpan Perubahan Draf" : "Simpan Draf Opname"}
          formId="opname-form"
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          scrollContainerRef={scrollRef}
        />

        {refsQuery.isError ? <ErrorState message={refsQuery.error.message} onRetry={() => void refsQuery.refetch()} /> : null}
        <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div ref={leftRef} className="space-y-5">
            <SurfaceCard className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text)]">Lokasi &amp; Catatan Sesi Opname</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <CraftSelect
                  id="opn-outlet"
                  label="Outlet"
                  disabled={isEdit}
                  value={outletId}
                  onChange={(v) => { setOutletId(v); setWarehouseId(""); setLines([makeLine(1)]); setLineSeq(2); }}
                  placeholder="Pilih outlet..."
                  options={(refs?.outlets ?? []).map((o) => ({ value: o.id, label: o.name }))}
                />
                <CraftSelect
                  id="opn-warehouse"
                  label="Gudang"
                  disabled={isEdit}
                  value={warehouseId}
                  onChange={(v) => { setWarehouseId(v); setLines([makeLine(1)]); setLineSeq(2); }}
                  placeholder="Pilih gudang..."
                  options={filteredWarehouses.map((w) => ({ value: w.id, label: w.name }))}
                />
                <div className="space-y-1.5 md:col-span-2">
                  <label htmlFor="opn-notes" className="block text-xs font-semibold text-[var(--text)]">Catatan Sesi (opsional)</label>
                  <textarea
                    id="opn-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mis. Opname rutin akhir pekan gudang kering"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--text)]">Daftar Hitung Fisik per Lot</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton type="button" variant="secondary" onClick={() => setScannerOpen(true)} className="min-h-9 gap-1.5 text-xs">
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    Scan Lot
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="secondary"
                    onClick={() => { setLines((prev) => [makeLine(lineSeq), ...prev]); setLineSeq((s) => s + 1); }}
                  >
                    + Tambah Baris Lot
                  </ActionButton>
                </div>
              </div>
              <div className="space-y-4">
                {lines.map((line, idx) => (
                  <OpnameLineCard
                    key={line.key}
                    line={line}
                    index={idx}
                    canRemove={lines.length > 1}
                    isDuplicate={Boolean(line.inventory_lot_id && duplicateLotIds.has(line.inventory_lot_id))}
                    wasteReasons={refs?.wasteReasons ?? []}
                    onOpenPicker={() => setPickerLineKey(line.key)}
                    onChange={(patch) => setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, ...patch } : l)))}
                    onRemove={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                  />
                ))}
              </div>
            </SurfaceCard>
          </div>

          <aside ref={asideContentRef} style={asideStyle} className={`space-y-4 lg:sticky lg:top-20 lg:self-start ${asideScrollCls}`}>
            <ContextualGuideBanner
              storageKey="opname-form-guide"
              title="Panduan Stock Opname"
              summary="Hitung ulang saldo fisik per lot. Selisih kurang wajib memiliki alasan waste untuk laporan biaya."
              compact
              defaultOpen={!lines.some((l) => Boolean(l.inventory_lot_id))}
              items={[
                { term: "Selisih Minus", description: "Otomatis menjadi beban waste setelah Owner/Admin memposting sesi." },
                { term: "Deteksi Drift", description: "Jika stok sistem berubah sebelum posting, server memberi konfirmasi 409." },
              ]}
            />
            <SurfaceCard className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text)]">Ringkasan Sesi</h2>
              <div className="space-y-2 border-y border-[var(--border)] py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Jumlah Baris Lot</span>
                  <span className="font-mono font-semibold tabular-nums">{lines.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Selisih Kurang</span>
                  <span className="font-mono font-semibold text-[var(--danger-fg)] tabular-nums">{shortageCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Selisih Lebih</span>
                  <span className="font-mono font-semibold text-[var(--info-fg)] tabular-nums">{surplusCount}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <ActionButton type="submit" disabled={saveMut.isPending} className="w-full justify-center">
                  {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan Draf" : "Simpan Draf Opname"}
                </ActionButton>
                <Link
                  href="/inventory?tab=opnames"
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
        outletId={outletId || undefined}
        warehouseId={warehouseId || undefined}
        hideEmpty={false}
        disabledIds={selectedIdsForModal}
        todayIso={todayIso}
        title="Pilih Lot untuk Stock Opname"
        onClose={() => setPickerLineKey(null)}
        onSelect={(lot) => { if (pickerLineKey) applyLotToLine(pickerLineKey, lot); }}
      />

      <CraftBarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleBarcodeScan}
        title="Pindai Barcode Lot Opname"
      />
    </div>
  );
}
