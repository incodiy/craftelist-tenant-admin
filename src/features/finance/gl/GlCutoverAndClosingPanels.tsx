"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ActionButton,
  ConfirmDialog,
  CraftDateInput,
  CraftSelect,
  ErrorState,
  formatIdr,
  InfoTooltip,
  SkeletonBlock,
  StatCard,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import type { SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useEntitlements } from "@/hooks/useEntitlements";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  activateCutover,
  closePeriod,
  getCutover,
  listPeriods,
  listYearEndClosings,
  previewYearEndClosing,
  runYearEndClosing,
  type FiscalPeriodDto,
  type YearEndClosingRunDto,
} from "@/lib/finance-gl-api";

type ClosingRow = YearEndClosingRunDto & Record<string, unknown>;

export function GlCutoverPanel({
  auth,
  enabled,
  canClosePeriod,
  todayIso,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  enabled: boolean;
  canClosePeriod: boolean;
  todayIso: string;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const qc = useQueryClient();
  const [cutCash, setCutCash] = useState("0");
  const [cutDate, setCutDate] = useState(todayIso);
  const [confirmCutOpen, setConfirmCutOpen] = useState(false);
  const [closeTarget, setCloseTarget] = useState<FiscalPeriodDto | null>(null);
  const cutIdemRef = useRef<string>("");

  useEffect(() => {
    if (todayIso && !cutDate) setCutDate(todayIso);
  }, [todayIso, cutDate]);

  const cutQ = useQuery({
    queryKey: ["fin-gl", "cutover", auth.tenantId],
    queryFn: () => getCutover(auth),
    enabled: Boolean(auth.token && auth.tenantId && enabled),
  });
  const perQ = useQuery({
    queryKey: ["fin-gl", "periods", auth.tenantId],
    queryFn: () => listPeriods(auth),
    enabled: Boolean(auth.token && auth.tenantId && enabled),
  });

  const cutMut = useMutation({
    mutationFn: () => {
      if (!cutIdemRef.current) {
        cutIdemRef.current = `cutover-${cutDate}-${Date.now()}`;
      }
      return activateCutover(auth, {
        period_year: Number(cutDate.slice(0, 4)),
        period_month: Number(cutDate.slice(5, 7)),
        cutover_date: cutDate,
        opening_cash_balance: cutCash || "0",
        idempotency_key: cutIdemRef.current,
      });
    },
    onSuccess: () => {
      cutIdemRef.current = "";
      setConfirmCutOpen(false);
      onFeedback({ kind: "success", text: "Cutover GL aktif & jurnal saldo awal seimbang diposting." });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => {
      setConfirmCutOpen(false);
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal mengaktifkan cutover." });
    },
  });

  const closeMut = useMutation({
    mutationFn: (id: string) => closePeriod(auth, id),
    onSuccess: () => {
      setCloseTarget(null);
      onFeedback({ kind: "success", text: "Periode fiskal ditutup (CLOSED)." });
      void qc.invalidateQueries({ queryKey: ["fin-gl", "periods"] });
    },
    onError: (e) => {
      setCloseTarget(null);
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menutup periode." });
    },
  });

  const c = cutQ.data?.data;
  const isActive = c?.gl_cutover_status === "ACTIVE";

  return (
    <div className="space-y-4">
      {cutQ.isError ? <ErrorState message={cutQ.error.message} onRetry={() => void cutQ.refetch()} /> : null}
      {perQ.isError ? <ErrorState message={perQ.error.message} onRetry={() => void perQ.refetch()} /> : null}

      {cutQ.isLoading ? (
        <SkeletonBlock className="h-32 w-full" />
      ) : c ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Status Cutover GL"
            value={isActive ? "Aktif" : "Menunggu"}
            tone={isActive ? "success" : "warning"}
          />
          <StatCard label="Persediaan Lot FEFO (1300)" value={formatIdr(c.inventory_lots_value)} tone="neutral" />
          <StatCard label="Piutang B2B Belum Lunas (1200)" value={formatIdr(c.unpaid_b2b_receivables_amount)} tone="info" />
          <StatCard label="Gateway Online In-Transit (1110)" value={formatIdr(c.unsettled_gateway_amount)} tone="primary" />
          <StatCard label="Nilai Buku Bersih CapEx" value={formatIdr(c.capex_net_book_value)} tone="neutral" />
          <StatCard label="Akumulasi Susut CapEx" value={formatIdr(c.capex_accumulated_depreciation)} tone="neutral" />
          <StatCard label="Utang PO TEMPO (2100)" value={formatIdr(c.unpaid_tempo_po_amount)} tone="warning" />
          <StatCard label="Kasbon Karyawan Aktif" value={formatIdr(c.active_cash_advances)} tone="info" />
        </div>
      ) : null}

      <SurfaceCard className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
              Aktifkan Cutover LITE → FULL
              <InfoTooltip
                title="Saldo Awal Cutover Sekali Jalan"
                content="Membukukan jurnal saldo awal otomatis (persediaan FEFO, aset CapEx bersih, piutang B2B, kasbon, clearing gateway online saja — mengecualikan Tunai/QRIS Statis/Transfer Manual, dan utang PO TEMPO). Setelah aktif, cutover tidak dapat dijalankan ulang."
              />
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Hanya kanal gateway online (QRIS Dinamis, VA, E-Wallet) yang masuk akun 1110 Clearing T+0.
            </p>
          </div>
          {isActive ? <StatusBadge label="Cutover Aktif" tone="success" dot /> : null}
        </div>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!canClosePeriod || isActive) return;
            setConfirmCutOpen(true);
          }}
          className="grid gap-3 md:grid-cols-3 md:items-end"
        >
          <div className="space-y-1 text-xs">
            <label htmlFor="cut-dt" className="block font-semibold text-[var(--text-muted)]">
              Tanggal Cutover
            </label>
            <CraftDateInput id="cut-dt" value={cutDate} onChange={setCutDate} allowClear={false} disabled={isActive || !canClosePeriod} />
          </div>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--text-muted)]">Saldo Awal Kas Bisnis (Rp)</span>
            <FormattedNumberInput
              value={cutCash}
              onValueChange={setCutCash}
              allowDecimal={false}
              disabled={isActive || !canClosePeriod}
              placeholder="0"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums disabled:opacity-60"
            />
          </label>
          <ActionButton type="submit" disabled={cutMut.isPending || isActive || !canClosePeriod}>
            {isActive ? "Sudah Aktif" : "Aktifkan Cutover GL"}
          </ActionButton>
        </form>
      </SurfaceCard>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(perQ.data?.data ?? []).map((p) => (
          <SurfaceCard key={p.id} className="flex items-center justify-between gap-2 p-3.5 text-xs">
            <div>
              <p className="font-mono font-bold text-[var(--text)]">
                {p.period_year}-{String(p.period_month).padStart(2, "0")}
              </p>
              <p className="text-[var(--text-muted)]">
                Cutover: {p.gl_cutover_status === "ACTIVE" ? "Aktif" : "Menunggu"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge label={p.status === "OPEN" ? "Terbuka" : "Ditutup"} tone={p.status === "OPEN" ? "success" : "danger"} />
              {p.status === "OPEN" && canClosePeriod ? (
                <ActionButton variant="secondary" onClick={() => setCloseTarget(p)}>
                  Tutup
                </ActionButton>
              ) : null}
            </div>
          </SurfaceCard>
        ))}
      </div>

      <ConfirmDialog
        open={confirmCutOpen}
        title="Aktifkan Cutover GL?"
        description={`Saldo awal per ${cutDate} dengan kas bisnis ${formatIdr(cutCash || "0")} akan diposting sebagai jurnal pembuka permanen. Tindakan ini hanya dapat dilakukan satu kali.`}
        confirmLabel="Ya, Aktifkan Cutover"
        loading={cutMut.isPending}
        onCancel={() => setConfirmCutOpen(false)}
        onConfirm={() => cutMut.mutate()}
      />
      <ConfirmDialog
        open={Boolean(closeTarget)}
        title="Tutup Periode Fiskal?"
        description={
          closeTarget
            ? `Periode ${closeTarget.period_year}-${String(closeTarget.period_month).padStart(2, "0")} akan dikunci menjadi CLOSED. Posting baru pada periode tersebut akan ditolak.`
            : ""
        }
        confirmLabel="Ya, Tutup Periode"
        danger
        loading={closeMut.isPending}
        onCancel={() => setCloseTarget(null)}
        onConfirm={() => closeTarget && closeMut.mutate(closeTarget.id)}
      />
    </div>
  );
}

export function GlYearEndClosingPanel({
  auth,
  enabled,
  canClosePeriod,
  defaultYear,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  enabled: boolean;
  canClosePeriod: boolean;
  defaultYear: number;
  onFeedback: (fb: SettingsFeedbackState) => void;
}) {
  const qc = useQueryClient();
  const { getModule } = useEntitlements();
  const [fiscalYear, setFiscalYear] = useState(String(defaultYear));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const idemRef = useRef<string>("");

  const finMod = getModule("finance");
  const rawCfg = (finMod as unknown as { config?: Record<string, unknown> } | undefined)?.config;
  const closingEnabled = rawCfg?.allow_year_end_closing !== false;

  const yearNum = Number(fiscalYear) || defaultYear;
  const previewQ = useQuery({
    queryKey: ["fin-gl", "yec-preview", auth.tenantId, yearNum],
    queryFn: () => previewYearEndClosing(auth, yearNum),
    enabled: Boolean(auth.token && auth.tenantId && enabled),
  });
  const listQ = useQuery({
    queryKey: ["fin-gl", "yec-list", auth.tenantId],
    queryFn: () => listYearEndClosings(auth),
    enabled: Boolean(auth.token && auth.tenantId && enabled),
  });

  const runMut = useMutation({
    mutationFn: () => {
      if (!idemRef.current) idemRef.current = `yec-${yearNum}-${Date.now()}`;
      return runYearEndClosing(auth, { fiscal_year: yearNum, idempotency_key: idemRef.current });
    },
    onSuccess: (res) => {
      idemRef.current = "";
      setConfirmOpen(false);
      onFeedback({
        kind: "success",
        text: `Tutup buku tahun ${res.data.fiscal_year} selesai (Laba Bersih: ${formatIdr(res.data.net_income)} → Akun 3300).`,
      });
      void qc.invalidateQueries({ queryKey: ["fin-gl"] });
    },
    onError: (e) => {
      setConfirmOpen(false);
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menjalankan tutup buku tahunan." });
    },
  });

  const p = previewQ.data?.data;
  const yearOptions = Array.from({ length: 6 }, (_, i) => {
    const y = defaultYear - 3 + i;
    return { value: String(y), label: String(y) };
  });

  const cols: CraftTableProps<ClosingRow>["columns"] = [
    { key: "fiscal_year", label_id: "Tahun Fiskal", label_en: "Year", render: (v) => <span className="font-mono text-xs font-bold">{String(v)}</span> },
    { key: "net_income", label_id: "Laba Bersih (ke 3300)", label_en: "Net", align: "right", render: (v) => <span className="font-mono text-xs font-bold tabular-nums">{formatIdr(String(v))}</span> },
    { key: "closed_by_name", label_id: "Ditutup Oleh", label_en: "By", render: (v) => <span className="text-xs">{String(v || "—")}</span> },
    { key: "created_at", label_id: "Waktu Eksekusi", label_en: "At", render: (v) => <span className="font-mono text-xs tabular-nums">{new Date(String(v)).toLocaleString("id-ID")}</span> },
  ];

  return (
    <div className="space-y-4">
      {!closingEnabled ? (
        <SurfaceCard className="border-[var(--warning)]/40 bg-[var(--warning)]/10 p-3.5 text-xs text-[var(--warning-fg)]">
          Fitur <code>allow_year_end_closing</code> belum aktif pada paket tenant ini. Hubungi Superadmin untuk mengaktifkan tutup buku tahunan.
        </SurfaceCard>
      ) : null}

      <SurfaceCard className="flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="w-40">
          <CraftSelect
            id="yec-year"
            label="Tahun Fiskal"
            value={fiscalYear}
            onChange={(v) => {
              setFiscalYear(v);
              idemRef.current = "";
            }}
            options={yearOptions}
          />
        </div>
        <ActionButton
          disabled={!canClosePeriod || !closingEnabled || Boolean(p?.already_closed) || runMut.isPending}
          onClick={() => setConfirmOpen(true)}
        >
          {p?.already_closed ? `Tahun ${yearNum} Sudah Ditutup` : `Tutup Buku Tahun ${yearNum}`}
        </ActionButton>
      </SurfaceCard>

      {previewQ.isError ? <ErrorState message={previewQ.error.message} onRetry={() => void previewQ.refetch()} /> : null}

      {p ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Pendapatan (4xxx)" value={formatIdr(p.total_revenue)} tone="success" />
          <StatCard label="Total Beban (5xxx/6xxx)" value={formatIdr(p.total_expense)} tone="warning" />
          <StatCard label="Laba / Rugi Bersih (→ 3300)" value={formatIdr(p.net_income)} tone={Number(p.net_income) >= 0 ? "info" : "danger"} />
          <StatCard label="Status Tutup Buku" value={p.already_closed ? "Sudah Ditutup" : `${p.open_periods_count} bln terbuka`} tone={p.already_closed ? "neutral" : "primary"} />
        </div>
      ) : null}

      {listQ.isError ? <ErrorState message={listQ.error.message} onRetry={() => void listQ.refetch()} /> : null}
      <CraftTable<ClosingRow>
        tableId="fin-gl-yec"
        tier="enterprise"
        language="id"
        data={(listQ.data?.data ?? []) as ClosingRow[]}
        columns={cols}
        isLoading={listQ.isLoading}
        emptyMessage="Belum ada riwayat tutup buku tahunan."
        enableRowDuplicate={false}
        enableAuditDrawer={false}
        onRefresh={() => void listQ.refetch()}
      />

      <ConfirmDialog
        open={confirmOpen}
        title={`Eksekusi Tutup Buku Tahun ${yearNum}?`}
        description="Seluruh saldo Pendapatan & Beban tahun tersebut akan dinolkan ke akun 3300 (Laba Ditahan) dan seluruh periode tahun itu akan dikunci menjadi CLOSED secara permanen."
        confirmLabel="Ya, Tutup Buku"
        danger
        loading={runMut.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => runMut.mutate()}
      />
    </div>
  );
}
