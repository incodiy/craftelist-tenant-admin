"use client";

import { useEffect, useState } from "react";
import {
  ActionButton,
  Check,
  CraftSelect,
  RotateCcw,
  SlidersHorizontal,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  formatIdrNum,
  gatewayApi,
  previewGrossUpFee,
  PROVIDER_META,
  type ChannelRuleDto,
  type FeeBreakdownDto,
  type GatewayFeeBearer,
  type GatewayFeeCalcMode,
  type GatewayProviderId,
  type SlotDraftState,
} from "./types";
import type { TenantAuthOptions } from "@/lib/api-client";

interface GatewayChannelFeesSectionProps {
  auth: TenantAuthOptions;
  provider: GatewayProviderId;
  draft: SlotDraftState;
  resetPending: boolean;
  onPatchDraft: (patch: Partial<SlotDraftState>) => void;
  onResetFees: () => void;
}

const SAMPLE_TICKETS = [50000, 120000, 250000, 500000];

export function GatewayChannelFeesSection({
  auth,
  provider,
  draft,
  resetPending,
  onPatchDraft,
  onResetFees,
}: GatewayChannelFeesSectionProps) {
  const [sampleAmount, setSampleAmount] = useState("120000");
  const [simChannel, setSimChannel] = useState(draft.channels[0]?.channel_code ?? "QRIS");
  const [simResult, setSimResult] = useState<FeeBreakdownDto | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const taxPct = Number(draft.fee_tax_rate_percent) || 0;
  const ticketNum = Math.max(0, Number(sampleAmount) || 0);
  const selectableChannels = draft.channels.filter((c) => c.category !== "HOSTED");
  const activeSimChannel = draft.channels.some((c) => c.channel_code === simChannel)
    ? simChannel
    : (draft.channels[0]?.channel_code ?? "");

  // Reset simulator state when switching provider so stale channel/results never leak across tabs.
  useEffect(() => {
    setSimResult(null);
    setSimError(null);
  }, [provider]);

  const updateChannel = (code: string, patch: Partial<ChannelRuleDto>) => {
    onPatchDraft({
      channels: draft.channels.map((c) => (c.channel_code === code ? { ...c, ...patch } : c)),
    });
  };

  const runServerSim = async () => {
    const ch = draft.channels.find((c) => c.channel_code === activeSimChannel) ?? draft.channels[0];
    if (!ch) return;
    setSimLoading(true);
    setSimError(null);
    try {
      const res = await gatewayApi.simulateFee(auth, {
        net_order_amount: String(ticketNum),
        fee_mode: ch.fee_mode,
        flat_fee_amount: ch.flat_fee_amount || "0",
        percent_fee_rate: ch.percent_fee_rate || "0",
        include_ppn: ch.include_ppn,
        tax_rate_percent: draft.fee_tax_rate_percent || "11",
        fee_bearer: draft.fee_bearer,
        split_merchant_pct: draft.fee_split_merchant_pct || "50",
      });
      setSimResult(res.data);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Gagal menghitung simulasi server.");
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <SurfaceCard className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text)]">
            3. Kanal Pembayaran &amp; Tarif Fee ({PROVIDER_META[provider].name})
          </h2>
        </div>
        <StatusBadge label={`Tersimpan khusus untuk ${PROVIDER_META[provider].name}`} tone="info" />
      </div>

      {/* 2-Column Interactive Channel Checkboxes */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {selectableChannels.map((ch) => (
          <button
            key={ch.channel_code}
            type="button"
            onClick={() => updateChannel(ch.channel_code, { is_enabled: !ch.is_enabled })}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition ${
              ch.is_enabled
                ? "border-[var(--primary)]/60 bg-[var(--primary)]/10 text-[var(--text)]"
                : "border-[var(--border)] bg-[var(--surface-elevated)]/30 text-[var(--text-muted)] hover:border-[var(--primary)]/40"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                  ch.is_enabled
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)]"
                }`}
              >
                {ch.is_enabled ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
              </span>
              <span className="truncate text-xs font-semibold">{ch.label}</span>
            </div>
            <span className="shrink-0 rounded-md bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              {ch.category}
            </span>
          </button>
        ))}
      </div>

      {/* Operational Policy */}
      <div
        className={`grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-4 sm:grid-cols-2 ${
          draft.fee_bearer === "SPLIT" ? "lg:grid-cols-3" : "lg:grid-cols-4"
        }`}
      >
        <CraftSelect
          id="gw-fee-bearer"
          label="Penanggung Biaya"
          value={draft.fee_bearer}
          onChange={(v) => onPatchDraft({ fee_bearer: v as GatewayFeeBearer })}
          options={[
            { value: "CUSTOMER", label: "Dibebankan ke Pelanggan (Gross-Up)" },
            { value: "MERCHANT", label: "Ditanggung Usaha (Beban MDR)" },
            { value: "SPLIT", label: "Bagi Rata / Split (%)" },
          ]}
        />
        {draft.fee_bearer === "SPLIT" ? (
          <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
            <span>Porsi Merchant (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              step="1"
              value={draft.fee_split_merchant_pct}
              onChange={(e) => onPatchDraft({ fee_split_merchant_pct: e.target.value })}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
            />
          </label>
        ) : null}
        <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
          <span>Tarif PPN Fee (%)</span>
          <input
            type="number"
            min={0}
            max={50}
            step="0.5"
            value={draft.fee_tax_rate_percent}
            onChange={(e) => onPatchDraft({ fee_tax_rate_percent: e.target.value })}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
          />
        </label>
        <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
          <span>Batas Kedaluwarsa (Jam)</span>
          <input
            type="number"
            min={1}
            max={168}
            value={draft.expiry_hours}
            onChange={(e) => onPatchDraft({ expiry_hours: e.target.value })}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
          />
        </label>
        <label
          className={`flex min-h-10 cursor-pointer items-center gap-2 self-end rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs font-semibold text-[var(--text)] ${
            draft.fee_bearer === "SPLIT" ? "sm:col-span-2 lg:col-span-2" : ""
          }`}
        >
          <input
            type="checkbox"
            checked={draft.auto_confirm_order}
            onChange={(e) => onPatchDraft({ auto_confirm_order: e.target.checked })}
            className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
          />
          Auto-Konfirmasi Order
        </label>
      </div>

      {/* Interactive Bakery Ticket Simulator */}
      <div className="space-y-3 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[var(--text)]">
              Simulator Tiket Bakery &amp; Verifikasi Gross-Up Server (rust_decimal)
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Uji dampak MDR terhadap harga jual &amp; penerimaan bersih usaha sebelum transaksi live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {SAMPLE_TICKETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setSampleAmount(String(amt))}
                className={`min-h-7 cursor-pointer rounded-full border px-2.5 font-mono text-[11px] font-semibold tabular-nums transition ${
                  Number(sampleAmount) === amt
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--primary)]"
                }`}
              >
                {amt / 1000}rb
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="block space-y-1 text-[11px] font-semibold text-[var(--text)]">
            <span>Nominal Order Bersih (Rp)</span>
            <input
              type="number"
              min={1000}
              value={sampleAmount}
              onChange={(e) => setSampleAmount(e.target.value)}
              className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums"
            />
          </label>
          <CraftSelect
            id="sim-channel"
            label="Kanal Simulasi"
            value={activeSimChannel}
            onChange={(v) => {
              setSimChannel(v);
              setSimResult(null);
              setSimError(null);
            }}
            options={draft.channels.map((c) => ({ value: c.channel_code, label: c.label }))}
          />
          <ActionButton
            type="button"
            variant="secondary"
            disabled={simLoading}
            onClick={() => void runServerSim()}
            className="min-h-9 text-xs"
          >
            {simLoading ? "Menghitung..." : "Hitung via Server"}
          </ActionButton>
        </div>
        {simError ? <p className="text-xs text-[var(--danger-fg)]">{simError}</p> : null}
        {simResult ? (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-4">
            <div>
              <p className="text-[10px] text-[var(--text-muted)]">Total Fee Gateway</p>
              <p className="font-mono text-xs font-bold tabular-nums text-[var(--text)]">
                {formatIdrNum(simResult.total_gateway_fee)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--text-muted)]">Dibayar Pelanggan</p>
              <p className="font-mono text-xs font-bold tabular-nums text-[var(--primary)]">
                {formatIdrNum(simResult.customer_total_charge)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--text-muted)]">Diterima Bersih Usaha</p>
              <p className="font-mono text-xs font-bold tabular-nums text-[var(--success-fg)]">
                {formatIdrNum(simResult.merchant_net_received)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--text-muted)]">Beban MDR Usaha</p>
              <p className={`font-mono text-xs font-bold tabular-nums ${Number(simResult.merchant_fee_amount) > 0 ? "text-amber-400" : "text-[var(--text-muted)]"}`}>
                {formatIdrNum(simResult.merchant_fee_amount)}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Gross-Up Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
              Tarif Biaya Layanan {PROVIDER_META[provider].name} (Gross-Up + PPN {draft.fee_tax_rate_percent}%)
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Menggunakan rumus gross-up eksak agar kas usaha menerima bersih 100% saat dibebankan ke pelanggan.
            </p>
          </div>
          <ActionButton
            type="button"
            variant="secondary"
            disabled={resetPending}
            onClick={onResetFees}
            className="min-h-8 gap-1.5 text-xs"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset Default
          </ActionButton>
        </div>

        <div className="space-y-2">
          {draft.channels.map((ch) => {
            const feePreview = previewGrossUpFee(ticketNum, ch, taxPct);
            return (
              <div
                key={ch.channel_code}
                className="grid items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 md:grid-cols-[minmax(0,1.4fr)_130px_110px_90px_auto]"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[var(--text)]">{ch.label}</p>
                  <p className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                    Contoh {formatIdrNum(ticketNum)} → Fee {formatIdrNum(feePreview)}
                  </p>
                </div>
                <select
                  aria-label={`Mode tarif ${ch.label}`}
                  value={ch.fee_mode}
                  onChange={(e) => updateChannel(ch.channel_code, { fee_mode: e.target.value as GatewayFeeCalcMode })}
                  className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium text-[var(--text)]"
                >
                  <option value="FLAT">Flat (Rp)</option>
                  <option value="PERCENT">Persen (%)</option>
                  <option value="MIXED">Campuran</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step="100"
                  disabled={ch.fee_mode === "PERCENT"}
                  aria-label={`Tarif flat ${ch.label}`}
                  value={ch.flat_fee_amount}
                  onChange={(e) => updateChannel(ch.channel_code, { flat_fee_amount: e.target.value })}
                  className="min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums disabled:opacity-40"
                />
                <input
                  type="number"
                  min={0}
                  max={49}
                  step="0.1"
                  disabled={ch.fee_mode === "FLAT"}
                  aria-label={`Tarif persen ${ch.label}`}
                  value={ch.percent_fee_rate}
                  onChange={(e) => updateChannel(ch.channel_code, { percent_fee_rate: e.target.value })}
                  className="min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs tabular-nums disabled:opacity-40"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={ch.include_ppn}
                    onChange={(e) => updateChannel(ch.channel_code, { include_ppn: e.target.checked })}
                    className="h-3.5 w-3.5 cursor-pointer accent-[var(--primary)]"
                  />
                  + PPN {draft.fee_tax_rate_percent}%
                </label>
              </div>
            );
          })}
        </div>
      </div>
    </SurfaceCard>
  );
}
