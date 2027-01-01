"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ActionButton,
  CraftDateInput,
  DetailDrawer,
  DetailKeyValueGrid,
  ErrorState,
  formatIdr,
  SkeletonBlock,
  StatusBadge,
} from "@craftelist/ui/primitives";
import { FinancePaginationBar } from "@/features/finance/FinancePaginationBar";
import type { TenantAuthOptions } from "@/lib/api-client";
export { CashLedgerDetailDrawer } from "./CashLedgerDetailDrawer";
import {
  getAccountLedger,
  getGatewaySettlementDetail,
  type AssetDepreciationRunDto,
  type CustomerReceivableDto,
  type GatewaySettlementDto,
  type JournalEntryDto,
  type TrialBalanceRowDto,
} from "@/lib/finance-gl-api";
import { glAccountTypeLabel, glSourceLabel, glStatusMeta } from "@/lib/gl-utils";

export function JournalDetailDrawer({
  entry,
  onClose,
  onPostDraft,
  onDeleteDraft,
  onReverse,
  busy,
}: {
  entry: JournalEntryDto | null;
  onClose: () => void;
  onPostDraft?: (entry: JournalEntryDto) => void;
  onDeleteDraft?: (entry: JournalEntryDto) => void;
  onReverse?: (entry: JournalEntryDto) => void;
  busy?: boolean;
}) {
  const totalDr = entry
    ? entry.lines.reduce((acc, l) => acc + Number(l.debit || 0), 0)
    : 0;
  const totalCr = entry
    ? entry.lines.reduce((acc, l) => acc + Number(l.credit || 0), 0)
    : 0;
  const stMeta = entry ? glStatusMeta(entry.status) : null;

  return (
    <DetailDrawer
      open={Boolean(entry)}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={entry ? `Jurnal ${entry.entry_no}` : "Detail Jurnal"}
      subtitle={entry?.description}
      badge={stMeta ? <StatusBadge label={stMeta.label} tone={stMeta.tone} dot /> : null}
      footer={
        <>
          {entry?.status === "DRAFT" && onDeleteDraft ? (
            <ActionButton variant="secondary" disabled={busy} onClick={() => onDeleteDraft(entry)}>
              Hapus Draf
            </ActionButton>
          ) : null}
          {entry?.status === "DRAFT" && onPostDraft ? (
            <ActionButton disabled={busy} onClick={() => onPostDraft(entry)}>
              Posting Jurnal
            </ActionButton>
          ) : null}
          {entry?.status === "POSTED" && onReverse ? (
            <ActionButton variant="secondary" disabled={busy} onClick={() => onReverse(entry)}>
              Buat Reversal
            </ActionButton>
          ) : null}
          <ActionButton variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        </>
      }
    >
      {entry ? (
        <div className="space-y-4">
          <DetailKeyValueGrid
            items={[
              { label: "Tanggal Jurnal", value: entry.entry_date, mono: true },
              { label: "Sumber Transaksi", value: glSourceLabel(entry.entry_source) },
              { label: "Dibuat Oleh", value: entry.created_by_name ?? "Sistem Otomatis" },
              { label: "Total Jurnal", value: formatIdr(entry.total_amount ?? String(totalDr)), mono: true },
              { label: "Waktu Posting", value: entry.posted_at ? new Date(entry.posted_at).toLocaleString("id-ID") : null, mono: true },
              { label: "Pembalikan Dari", value: entry.reversal_of_entry_id, mono: true },
              ...(entry.reversal_reason
                ? [{ label: "Alasan Pembalikan", value: entry.reversal_reason, fullWidth: true }]
                : []),
            ]}
          />

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text)]">
              Rincian Baris Debit &amp; Kredit ({entry.lines.length} baris)
            </h3>
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
              {entry.lines.map((line) => (
                <div
                  key={line.id}
                  className="grid gap-2 px-3.5 py-2.5 text-xs sm:grid-cols-[minmax(0,1fr)_130px_130px] sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--text)]">
                      <span className="font-mono text-[var(--primary)]">{line.account_code}</span>{" "}
                      — {line.account_name}
                    </p>
                    {line.memo ? <p className="text-[11px] text-[var(--text-muted)]">{line.memo}</p> : null}
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="block text-[10px] text-[var(--text-muted)] sm:hidden">Debit</span>
                    <span className="font-mono tabular-nums text-[var(--text)]">
                      {Number(line.debit) > 0 ? formatIdr(line.debit) : "—"}
                    </span>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="block text-[10px] text-[var(--text-muted)] sm:hidden">Kredit</span>
                    <span className="font-mono tabular-nums text-[var(--text)]">
                      {Number(line.credit) > 0 ? formatIdr(line.credit) : "—"}
                    </span>
                  </div>
                </div>
              ))}
              <div className="grid gap-2 bg-[var(--surface-elevated)]/60 px-3.5 py-2.5 text-xs font-bold sm:grid-cols-[minmax(0,1fr)_130px_130px]">
                <span>Total (Harus Berimbang)</span>
                <span className="font-mono tabular-nums sm:text-right">{formatIdr(String(totalDr))}</span>
                <span className="font-mono tabular-nums sm:text-right">{formatIdr(String(totalCr))}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function AccountLedgerDrawer({
  auth,
  account,
  onClose,
  onOpenJournal,
}: {
  auth: TenantAuthOptions;
  account: TrialBalanceRowDto | null;
  onClose: () => void;
  onOpenJournal?: (entryNo: string) => void;
}) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  useEffect(() => {
    setPage(1);
  }, [account?.account_id]);

  const q = useQuery({
    queryKey: ["fin-gl", "account-ledger", auth.tenantId, account?.account_id, dateFrom, dateTo, page, perPage],
    queryFn: () =>
      getAccountLedger(auth, account!.account_id, {
        page,
        perPage,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
    enabled: Boolean(auth.token && auth.tenantId && account?.account_id),
  });

  const meta = q.data?.meta;

  return (
    <DetailDrawer
      open={Boolean(account)}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={account ? `Buku Besar: ${account.code} — ${account.name}` : "Buku Besar Akun"}
      subtitle={
        account
          ? `Tipe: ${glAccountTypeLabel(account.account_type)} · Saldo akhir: ${formatIdr(account.ending_balance)}`
          : undefined
      }
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {account ? (
        <div className="space-y-4">
          <DetailKeyValueGrid
            columns={3}
            items={[
              { label: "Total Debit", value: formatIdr(account.total_debit), mono: true },
              { label: "Total Kredit", value: formatIdr(account.total_credit), mono: true },
              { label: "Saldo Akhir", value: formatIdr(account.ending_balance), mono: true },
            ]}
          />

          <div className="flex flex-wrap items-end gap-2">
            <div className="w-40 space-y-1 text-xs">
              <label htmlFor="al-from" className="block font-semibold text-[var(--text-muted)]">Dari</label>
              <CraftDateInput id="al-from" value={dateFrom} onChange={(v) => { setDateFrom(v); setPage(1); }} />
            </div>
            <div className="w-40 space-y-1 text-xs">
              <label htmlFor="al-to" className="block font-semibold text-[var(--text-muted)]">s.d.</label>
              <CraftDateInput id="al-to" value={dateTo} onChange={(v) => { setDateTo(v); setPage(1); }} />
            </div>
            {(dateFrom || dateTo) ? (
              <ActionButton variant="secondary" onClick={() => { setDateFrom(""); setDateTo(""); setPage(1); }}>
                Reset
              </ActionButton>
            ) : null}
          </div>

          {q.isLoading ? (
            <SkeletonBlock className="h-32 w-full" />
          ) : q.isError ? (
            <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
          ) : !(q.data?.data.length) ? (
            <p className="rounded-xl border border-[var(--border)] p-4 text-center text-xs text-[var(--text-muted)]">
              Belum ada mutasi jurnal pada akun ini.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
              {q.data.data.map((line) => (
                <button
                  key={line.line_id}
                  type="button"
                  onClick={() => onOpenJournal?.(line.entry_no)}
                  className="grid w-full cursor-pointer gap-1.5 px-3.5 py-2.5 text-left text-xs transition hover:bg-[var(--surface-elevated)]/60 sm:grid-cols-[minmax(0,1fr)_120px_120px] sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-bold text-[var(--primary)]">
                      {line.entry_no} · {line.entry_date}
                    </p>
                    <p className="truncate font-medium text-[var(--text)]">{line.description}</p>
                    {line.memo ? <p className="text-[11px] text-[var(--text-muted)]">{line.memo}</p> : null}
                  </div>
                  <span className="font-mono tabular-nums sm:text-right">{Number(line.debit) > 0 ? formatIdr(line.debit) : "—"}</span>
                  <span className="font-mono tabular-nums sm:text-right">{Number(line.credit) > 0 ? formatIdr(line.credit) : "—"}</span>
                </button>
              ))}
            </div>
          )}

          {meta ? (
            <FinancePaginationBar
              idPrefix="al-drawer"
              unitLabel="mutasi"
              page={meta.current_page}
              perPage={meta.per_page}
              total={meta.total}
              onPageChange={setPage}
              onPerPageChange={setPerPage}
            />
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function GatewaySettlementDetailDrawer({
  auth,
  settlement,
  onClose,
}: {
  auth: TenantAuthOptions;
  settlement: GatewaySettlementDto | null;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ["fin-recon", "settlement-detail", auth.tenantId, settlement?.id],
    queryFn: () => getGatewaySettlementDetail(auth, settlement!.id),
    enabled: Boolean(auth.token && auth.tenantId && settlement?.id),
  });
  const detail = q.data?.data;

  return (
    <DetailDrawer
      open={Boolean(settlement)}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={settlement ? `Settlement ${settlement.provider} · ${settlement.bank_reference}` : "Detail Settlement"}
      subtitle={settlement ? `Tanggal pencairan bank: ${settlement.payout_date}` : undefined}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {settlement ? (
        <div className="space-y-4">
          <DetailKeyValueGrid
            columns={3}
            items={[
              { label: "Bruto (Net Refund)", value: formatIdr(settlement.gross_amount), mono: true },
              { label: "MDR + PPN", value: formatIdr(String(Number(settlement.total_mdr_fee) + Number(settlement.total_ppn_fee))), mono: true },
              { label: "Diterima Bersih", value: formatIdr(settlement.net_received), mono: true },
              { label: "Selisih Bank", value: formatIdr(settlement.variance_amount), mono: true },
              { label: "Jumlah Baris Item", value: `${settlement.items_count} item`, mono: true },
              { label: "ID Jurnal GL", value: settlement.journal_entry_id, mono: true },
            ]}
          />
          {q.isLoading ? (
            <SkeletonBlock className="h-28 w-full" />
          ) : q.isError ? (
            <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
          ) : detail && detail.items.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide">Rincian Item Clearing</h3>
              <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                {detail.items.map((it) => (
                  <div key={it.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div className="space-y-0.5">
                      <StatusBadge label={it.item_kind} tone={it.item_kind === "PAYMENT" ? "success" : "warning"} />
                      {it.memo ? <p className="text-[11px] text-[var(--text-muted)]">{it.memo}</p> : null}
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="font-bold text-[var(--text)]">{formatIdr(it.gross_amount)}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        MDR {formatIdr(it.fee_amount)} · PPN {formatIdr(it.ppn_fee_amount)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function DepreciationDetailDrawer({
  run,
  onClose,
}: {
  run: AssetDepreciationRunDto | null;
  onClose: () => void;
}) {
  return (
    <DetailDrawer
      open={Boolean(run)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={run ? `Penyusutan: ${run.asset_name}` : "Detail Penyusutan"}
      subtitle={run ? `Periode ${run.period_year}-${String(run.period_month).padStart(2, "0")}` : undefined}
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {run ? (
        <DetailKeyValueGrid
          columns={1}
          items={[
            { label: "Aset CapEx", value: run.asset_name },
            { label: "Periode Fiskal", value: `${run.period_year}-${String(run.period_month).padStart(2, "0")}`, mono: true },
            { label: "Nominal Penyusutan", value: formatIdr(run.amount), mono: true },
            { label: "ID Jurnal GL", value: run.journal_entry_id, mono: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}

export function ReceivableDetailDrawer({
  receivable,
  onClose,
}: {
  receivable: CustomerReceivableDto | null;
  onClose: () => void;
}) {
  const remaining = receivable
    ? Math.max(0, Number(receivable.total_amount) - Number(receivable.paid_amount))
    : 0;

  return (
    <DetailDrawer
      open={Boolean(receivable)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={receivable ? `Invoice B2B ${receivable.invoice_no}` : "Detail Piutang"}
      subtitle={receivable?.customer_name}
      badge={
        receivable ? (
          <StatusBadge
            label={receivable.status}
            tone={receivable.status === "PAID" ? "success" : receivable.status === "OVERDUE" ? "danger" : "warning"}
            dot
          />
        ) : null
      }
      footer={<ActionButton variant="secondary" onClick={onClose}>Tutup</ActionButton>}
    >
      {receivable ? (
        <DetailKeyValueGrid
          items={[
            { label: "Klien B2B", value: receivable.customer_name },
            { label: "Jatuh Tempo", value: receivable.due_date, mono: true },
            { label: "Total Tagihan", value: formatIdr(receivable.total_amount), mono: true },
            { label: "Sudah Dibayar", value: formatIdr(receivable.paid_amount), mono: true },
            { label: "Sisa Piutang", value: formatIdr(String(remaining)), mono: true, fullWidth: true },
            { label: "Catatan", value: receivable.notes, fullWidth: true },
          ]}
        />
      ) : null}
    </DetailDrawer>
  );
}
