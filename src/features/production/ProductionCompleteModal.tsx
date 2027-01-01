"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ActionButton,
  AlertTriangle,
  CraftDateInput,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { useTenantTimezone } from "@/hooks/useTenantTimezone";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import { addDaysToIsoDate } from "@/lib/date-utils";
import type { MasterRefItem } from "@/lib/f3-api";
import {
  completeProductionBatch,
  createIdempotencyKey,
  type ProductionBatchDto,
} from "@/lib/f4-production-api";
import {
  computeYieldPercent,
  filterStorageLocationsForOutlet,
  formatCleanQty,
  isValidNonNegativeDecimal,
  stripTrailingDecimalZeros,
} from "./production-utils";

interface StorageLocationRef extends MasterRefItem {
  warehouse_name?: string;
  outlet_id?: string | null;
  is_central_kitchen?: boolean;
}

export function ProductionCompleteModal({
  auth,
  batch,
  onClose,
  onCompleted,
}: {
  auth: TenantAuthOptions;
  batch: ProductionBatchDto | null;
  onClose: () => void;
  onCompleted: (result: ProductionBatchDto) => void;
}) {
  const { todayIso } = useTenantTimezone(auth);
  const draftIdemKeyRef = useRef<string>("");
  const [actualYield, setActualYield] = useState("");
  const [wasteReasonId, setWasteReasonId] = useState("");
  const [outLocationId, setOutLocationId] = useState("");
  const [outExpiry, setOutExpiry] = useState("");
  const [notes, setNotes] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!batch) return;
    draftIdemKeyRef.current = createIdempotencyKey("batch");
    setActualYield(stripTrailingDecimalZeros(batch.expected_yield_qty));
    setWasteReasonId("");
    setOutLocationId("");
    const shelfDays = batch.default_shelf_life_days;
    setOutExpiry(
      shelfDays && shelfDays > 0 ? addDaysToIsoDate(todayIso, shelfDays) : "",
    );
    setNotes(batch.notes ?? "");
    setLocalError(null);
  }, [batch, todayIso]);

  const reasonsQ = useQuery({
    queryKey: ["tenant", "masters", "waste-reasons", auth.tenantId],
    queryFn: () =>
      tenantRequest<MasterRefItem[]>("/masters/waste-reasons?page=1&per_page=100", { method: "GET" }, auth),
    enabled: Boolean(batch && auth.token && auth.tenantId),
  });

  const locationsQ = useQuery({
    queryKey: ["tenant", "masters", "storage-locations", auth.tenantId],
    queryFn: () =>
      tenantRequest<StorageLocationRef[]>(
        "/masters/storage-locations?page=1&per_page=100",
        { method: "GET" },
        auth,
      ),
    enabled: Boolean(batch && auth.token && auth.tenantId),
  });

  const outletLocations = useMemo(
    () => filterStorageLocationsForOutlet(locationsQ.data?.data ?? [], batch?.outlet_id ?? ""),
    [locationsQ.data, batch?.outlet_id],
  );

  const isZeroYield =
    actualYield.trim() !== "" &&
    isValidNonNegativeDecimal(actualYield) &&
    Number(actualYield.trim()) === 0;
  const yieldPct = batch ? computeYieldPercent(batch.expected_yield_qty, actualYield) : null;

  const completeMut = useMutation({
    mutationFn: () => {
      if (!batch) throw new Error("Batch tidak dipilih.");
      if (!isValidNonNegativeDecimal(actualYield)) {
        throw new Error("Hasil aktual harus angka non-negatif (maks. 4 desimal).");
      }
      if (isZeroYield && !wasteReasonId) {
        throw new Error("Pilih alasan gagal produksi ketika hasil aktual = 0.");
      }
      if (!isZeroYield && outExpiry && outExpiry < todayIso) {
        throw new Error("Tanggal kedaluwarsa output tidak boleh lebih awal dari hari ini.");
      }
      return completeProductionBatch(
        auth,
        batch.id,
        {
          actual_yield_qty: actualYield.trim(),
          waste_reason_id: isZeroYield ? wasteReasonId : undefined,
          output_expiry_date: !isZeroYield && outExpiry ? outExpiry : undefined,
          output_storage_location_id: !isZeroYield && outLocationId ? outLocationId : undefined,
          notes: notes.trim() || undefined,
        },
        draftIdemKeyRef.current || createIdempotencyKey("batch"),
      );
    },
    onSuccess: (res) => {
      onCompleted(res.data);
    },
    onError: (err) => {
      setLocalError(err instanceof Error ? err.message : "Gagal menyelesaikan batch.");
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    completeMut.mutate();
  };

  return (
    <DetailDrawer
      open={Boolean(batch)}
      onClose={() => {
        if (!completeMut.isPending) onClose();
      }}
      title={batch ? `Selesaikan Batch ${batch.batch_code}` : "Selesaikan Batch"}
      subtitle={
        batch
          ? `${batch.recipe_name} · Output: ${batch.output_item_name} (${batch.outlet_name})`
          : undefined
      }
      badge={
        batch ? (
          <StatusBadge
            label={isZeroYield ? "Gagal Total (Waste)" : "Penyelesaian Batch"}
            tone={isZeroYield ? "danger" : "info"}
            dot
          />
        ) : null
      }
      maxWidthClass="max-w-xl"
      footer={
        <>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={completeMut.isPending}
            onClick={onClose}
          >
            Batal
          </ActionButton>
          <ActionButton
            type="submit"
            form="complete-batch-form"
            variant={isZeroYield ? "danger" : "primary"}
            loading={completeMut.isPending}
          >
            {isZeroYield ? "Catat Gagal Total" : "Simpan & Terbitkan Lot"}
          </ActionButton>
        </>
      }
    >
      {batch ? (
        <form id="complete-batch-form" onSubmit={handleSubmit} className="space-y-4">
          {localError ? (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-fg)]">
              {localError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-3 text-xs">
            <div>
              <p className="text-[var(--text-muted)]">Target Hasil Produksi</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[var(--text)]">
                {formatCleanQty(batch.expected_yield_qty, 4)} {batch.base_unit_code}
              </p>
            </div>
            {yieldPct !== null ? (
              <StatusBadge
                label={`Capaian ${yieldPct.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`}
                tone={yieldPct === 0 ? "danger" : yieldPct < 90 ? "warning" : "success"}
                dot
              />
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="complete-actual-yield" className="block text-xs font-semibold text-[var(--text)]">
              Hasil Aktual ({batch.base_unit_code}) <span className="text-[var(--danger-fg)]">*</span>
            </label>
            <FormattedNumberInput
              id="complete-actual-yield"
              value={actualYield}
              onValueChange={setActualYield}
              allowDecimal
              placeholder="Contoh: 5 (isi 0 jika gagal total)"
              required
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
            />
            <p className="text-[11px] text-[var(--text-muted)]">
              Isi <span className="font-mono font-semibold">0</span> bila seluruh adonan gagal/rusak. Sistem membukukan 100% biaya bahan ke Beban Waste produksi.
            </p>
          </div>

          {isZeroYield ? (
            <div className="space-y-3 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-bg)]/50 p-3.5">
              <div className="flex items-start gap-2 text-xs text-[var(--danger-fg)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  <strong>Aturan Single-Source Waste:</strong> Biaya bahan yang terpotong FEFO dicatat satu kali pada batch ini (<em>Gagal Total</em>) tanpa membuat baris ganda di Write-Off lot.
                </p>
              </div>
              {reasonsQ.isError ? (
                <ErrorState message={reasonsQ.error.message} onRetry={() => void reasonsQ.refetch()} />
              ) : (
                <CraftSelect
                  id="complete-waste-reason"
                  label="Alasan Gagal Produksi"
                  value={wasteReasonId}
                  onChange={setWasteReasonId}
                  placeholder="Pilih alasan gagal..."
                  loading={reasonsQ.isLoading}
                  emptyMessage="Belum ada master alasan waste"
                  searchable
                  options={(reasonsQ.data?.data ?? []).map((r) => ({ value: r.id, label: r.name }))}
                />
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="complete-expiry" className="block text-xs font-semibold text-[var(--text)]">
                  Tanggal Kedaluwarsa Output
                  {batch.default_shelf_life_days ? (
                    <span className="ml-1 font-normal text-[var(--text-muted)]">
                      (saran +{batch.default_shelf_life_days} hr)
                    </span>
                  ) : null}
                </label>
                <CraftDateInput
                  id="complete-expiry"
                  ariaLabel="Tanggal Kedaluwarsa Output"
                  value={outExpiry}
                  min={todayIso}
                  onChange={setOutExpiry}
                  placeholder="Pilih tanggal kedaluwarsa..."
                />
              </div>
              {locationsQ.isError ? (
                <ErrorState message={locationsQ.error.message} onRetry={() => void locationsQ.refetch()} />
              ) : (
                <CraftSelect
                  id="complete-location"
                  label="Lokasi Simpan Output"
                  value={outLocationId}
                  onChange={setOutLocationId}
                  placeholder="Gunakan default item..."
                  loading={locationsQ.isLoading}
                  emptyMessage="Belum ada lokasi di outlet ini"
                  searchable
                  options={outletLocations.map((loc) => ({
                    value: loc.id,
                    label: loc.warehouse_name ? `${loc.name} · ${loc.warehouse_name}` : loc.name,
                  }))}
                />
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="complete-notes" className="block text-xs font-semibold text-[var(--text)]">
              Catatan Dapur (opsional)
            </label>
            <textarea
              id="complete-notes"
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Suhu oven 180°C selama 35 menit, hasil mengembang baik..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
            />
          </div>
        </form>
      ) : null}
    </DetailDrawer>
  );
}
