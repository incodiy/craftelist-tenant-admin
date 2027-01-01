"use client";

import {
  CraftDateInput,
  CraftSelect,
  InfoTooltip,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { PurchasePaymentStatus } from "@/lib/f4-api";
import { PAY_STATUS_OPTIONS } from "./inventory-labels";
import {
  type PurchaseOutletRef,
  type PurchasePaymentMethodRef,
  type PurchaseSupplierRef,
} from "./purchase-form-utils";

interface PurchaseHeaderCardProps {
  loading: boolean;
  loadingOutlets: boolean;
  loadingSuppliers: boolean;
  loadingPaymentMethods: boolean;
  timeZone: string;
  outlets: ReadonlyArray<PurchaseOutletRef>;
  suppliers: ReadonlyArray<PurchaseSupplierRef>;
  paymentMethods: ReadonlyArray<PurchasePaymentMethodRef>;
  selectedSupplier: PurchaseSupplierRef | null;
  outletId: string;
  supplierId: string;
  purchaseDate: string;
  payStatus: PurchasePaymentStatus;
  paymentMethodId: string;
  paidAmount: string;
  dueDate: string;
  notes: string;
  onOutletChange: (val: string) => void;
  onSupplierChange: (val: string) => void;
  onPurchaseDateChange: (val: string) => void;
  onPayStatusChange: (val: PurchasePaymentStatus) => void;
  onPaymentMethodChange: (val: string) => void;
  onPaidAmountChange: (val: string) => void;
  onDueDateChange: (val: string) => void;
  onNotesChange: (val: string) => void;
}

export function PurchaseHeaderCard({
  loading,
  loadingOutlets,
  loadingSuppliers,
  loadingPaymentMethods,
  timeZone,
  outlets,
  suppliers,
  paymentMethods,
  selectedSupplier,
  outletId,
  supplierId,
  purchaseDate,
  payStatus,
  paymentMethodId,
  paidAmount,
  dueDate,
  notes,
  onOutletChange,
  onSupplierChange,
  onPurchaseDateChange,
  onPayStatusChange,
  onPaymentMethodChange,
  onPaidAmountChange,
  onDueDateChange,
  onNotesChange,
}: PurchaseHeaderCardProps) {
  return (
    <SurfaceCard className="space-y-4">
      <h2 className="text-base font-bold text-[var(--text)]">Informasi Header Pembelian</h2>
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <SkeletonBlock className="h-14 w-full" />
          <SkeletonBlock className="h-14 w-full" />
          <SkeletonBlock className="h-14 w-full" />
          <SkeletonBlock className="h-14 w-full" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <CraftSelect
            id="po-outlet"
            label="Outlet Penerima"
            searchable
            loading={loadingOutlets}
            emptyMessage="Belum ada outlet aktif."
            value={outletId}
            onChange={onOutletChange}
            placeholder="Pilih outlet..."
            options={outlets.map((o) => ({
              value: o.id,
              label: o.name,
              description: o.code,
            }))}
          />
          <CraftSelect
            id="po-supplier"
            label="Pemasok"
            searchable
            loading={loadingSuppliers}
            emptyMessage="Belum ada pemasok di Master Data."
            value={supplierId}
            onChange={onSupplierChange}
            placeholder="Pilih pemasok..."
            options={suppliers.map((s) => ({
              value: s.id,
              label: s.name,
              badge:
                s.default_payment_terms_days > 0
                  ? `Termin ${s.default_payment_terms_days}h`
                  : "Tunai",
              description: `${s.code}${s.phone ? ` · ${s.phone}` : ""}`,
            }))}
          />
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <label htmlFor="po-date" className="block text-xs font-semibold text-[var(--text)]">
                Tanggal Pembelian
              </label>
              <InfoTooltip
                title="Tanggal Nota"
                content={`Mengikuti zona waktu bisnis ${timeZone}. Dipakai sebagai acuan kode lot dan periode buku kas.`}
              />
            </div>
            <CraftDateInput
              id="po-date"
              ariaLabel="Tanggal Pembelian"
              value={purchaseDate}
              onChange={onPurchaseDateChange}
              allowClear={false}
              required
            />
          </div>
          <CraftSelect
            id="po-pay-status"
            label="Status Pembayaran"
            value={payStatus}
            onChange={(v) => onPayStatusChange(v as PurchasePaymentStatus)}
            options={PAY_STATUS_OPTIONS}
          />
          {payStatus !== "TEMPO" ? (
            <CraftSelect
              id="po-pay-method"
              label="Metode Pembayaran"
              loading={loadingPaymentMethods}
              emptyMessage="Belum ada metode bayar aktif."
              value={paymentMethodId}
              onChange={onPaymentMethodChange}
              placeholder="Pilih metode bayar..."
              options={paymentMethods.map((pm) => ({
                value: pm.id,
                label: pm.name,
                description: pm.code,
              }))}
            />
          ) : null}
          {payStatus === "PARTIAL" ? (
            <div className="space-y-1.5">
              <label htmlFor="po-paid-amt" className="block text-xs font-semibold text-[var(--text)]">
                Nominal Dibayar Awal (Rp)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
                  Rp
                </span>
                <FormattedNumberInput
                  id="po-paid-amt"
                  value={paidAmount}
                  onValueChange={onPaidAmountChange}
                  allowDecimal
                  placeholder="0"
                  required
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 font-mono text-sm tabular-nums"
                />
              </div>
            </div>
          ) : null}
          {payStatus !== "LUNAS" ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label htmlFor="po-due-date" className="block text-xs font-semibold text-[var(--text)]">
                  Tanggal Jatuh Tempo
                </label>
                {selectedSupplier && selectedSupplier.default_payment_terms_days > 0 ? (
                  <InfoTooltip
                    title="Termin Standar Supplier"
                    content={`Otomatis mengikuti termin ${selectedSupplier.default_payment_terms_days} hari dari data master ${selectedSupplier.name}.`}
                  />
                ) : null}
              </div>
              <CraftDateInput
                id="po-due-date"
                ariaLabel="Tanggal Jatuh Tempo"
                value={dueDate}
                min={purchaseDate}
                onChange={onDueDateChange}
                placeholder="Pilih jatuh tempo..."
              />
            </div>
          ) : null}
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="po-notes" className="block text-xs font-semibold text-[var(--text)]">
              Catatan Nota / Pengiriman (opsional)
            </label>
            <textarea
              id="po-notes"
              rows={2}
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Mis. No. surat jalan supplier, kondisi barang diterima..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
            />
          </div>
        </div>
      )}
    </SurfaceCard>
  );
}
