"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CraftTable } from "@craftelist/ui/table";
import {
  ActionButton, AlertTriangle, Calendar, ConfirmDialog, CraftDateInput, CraftSelect,
  DetailDrawer, EmptyState, ErrorState, FeedbackBanner, Maximize2, Minimize2,
  RowActions, StatCard, StatusBadge, SurfaceCard,
} from "@craftelist/ui/primitives";
import { FormattedNumberInput } from "@/components/FormattedNumberInput";
import { SalesSubNav } from "@/components/GroupSubNavs";
import { PageHeader } from "@/components/PageHeader";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { addDaysToIsoDate } from "@/lib/date-utils";
import {
  bulkUpsertPoQuotas, deletePoQuota, getHolidaysYearStatus, getPoQuotaCalendar,
  importTenantHolidays, listPoQuotas, reconcilePoQuotas, syncHolidaysFromEnvFeed,
  updatePoQuota, upsertPoQuota, type PoQuotaCalendarDay,
} from "@/lib/f5-api";
import { updateOutlet } from "@/lib/outlets-api";
import { getPosTenantProfile, listPosOutlets } from "@/lib/pos-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getTodayIsoInTimezone } from "@/features/pos/pos-utils";
import { getOrderRoleFlags } from "./orderColumns";
import { PoQuotaBulkModal } from "./PoQuotaBulkModal";
import { PoQuotaCalendarGrid } from "./PoQuotaCalendarGrid";
import { PoQuotaCapacityChart } from "./PoQuotaCapacityChart";
import { PoQuotaDayDrawer } from "./PoQuotaDayDrawer";
import { PoQuotaHolidayModal } from "./PoQuotaHolidayModal";
import { PoQuotaOutletRulesModal } from "./PoQuotaOutletRulesModal";
import {
  buildPoQuotaTableChips,
  CALENDAR_RANGE_OPTIONS,
  formatQuotaCapacityLabel,
  formatWeekdayList,
  type CalendarRangeDays,
  type PoQuotaRowItem,
} from "./poQuotaUtils";

const PAGE_SIZE = 50;

export function PoQuotasManager() {
  const qc = useQueryClient();
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { isOwnerOrAdmin } = getOrderRoleFlags(activeRole);
  const { activeOutletId, outletIdParam } = useActiveOutlet();

  const [viewMode, setViewMode] = useState<"calendar" | "table">("calendar");
  const [rangeDays, setRangeDays] = useState<CalendarRangeDays>(30);
  const [showPast, setShowPast] = useState(false);
  const [page, setPage] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState("");
  const [inspectedDay, setInspectedDay] = useState<PoQuotaCalendarDay | null>(null);

  const [editMode, setEditMode] = useState<"create" | "edit">("create");
  const [editingQuotaId, setEditingQuotaId] = useState<string | null>(null);
  const [editingUsed, setEditingUsed] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [holidayOpen, setHolidayOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<{ id: string; date: string } | null>(null);
  const [closeConfirmRow, setCloseConfirmRow] = useState<PoQuotaRowItem | null>(null);

  const [formOutletId, setFormOutletId] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [limit, setLimit] = useState("40");
  const [isClosed, setIsClosed] = useState(false);
  const [isUnlimited, setIsUnlimited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  const auth = { token, tenantId };
  const enabled = Boolean(token && tenantId);

  const profileQuery = useQuery({ queryKey: ["tenant-profile", tenantId], queryFn: () => getPosTenantProfile(auth), enabled, staleTime: 5 * 60_000 });
  const tenantTz = profileQuery.data?.data?.timezone || "Asia/Jakarta";
  const todayIso = useMemo(() => getTodayIsoInTimezone(tenantTz), [tenantTz]);
  const currentYear = Number(todayIso.slice(0, 4)) || new Date().getUTCFullYear();

  const outletsQuery = useQuery({ queryKey: ["pos-outlets", tenantId], queryFn: () => listPosOutlets(auth), enabled, staleTime: 5 * 60_000 });
  const outlets = outletsQuery.data?.data ?? [];
  const calOutletId = activeOutletId || selectedOutletId || outlets[0]?.id || "";
  const outletMap = useMemo(() => new Map(outlets.map((o) => [o.id, o.name])), [outlets]);

  const calendarQuery = useQuery({
    queryKey: ["po-quota-calendar", tenantId, calOutletId, todayIso, rangeDays],
    queryFn: () => getPoQuotaCalendar(auth, { outletId: calOutletId, dateFrom: todayIso, days: rangeDays }),
    enabled: Boolean(enabled && calOutletId),
  });

  const quotasQuery = useQuery({
    queryKey: ["po-quotas", tenantId, activeOutletId ?? "all", showPast ? "all" : todayIso, page],
    queryFn: () => listPoQuotas(auth, { outletId: outletIdParam, dateFrom: showPast ? undefined : todayIso, page, perPage: PAGE_SIZE }),
    enabled,
  });

  const holidaysQuery = useQuery({
    queryKey: ["po-holidays-status", tenantId, currentYear],
    queryFn: () => getHolidaysYearStatus(auth, currentYear),
    enabled,
  });

  const cal = calendarQuery.data?.data;
  const calDays = cal?.days ?? [];
  const rows: PoQuotaRowItem[] = useMemo(
    () => (quotasQuery.data?.data ?? []).map((q) => ({ ...q, outlet_name: outletMap.get(q.outlet_id) ?? q.outlet_id.slice(0, 8) })),
    [quotasQuery.data, outletMap],
  );
  const tableChips = useMemo(() => buildPoQuotaTableChips(rows), [rows]);
  const totalCount = quotasQuery.data?.meta?.total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const invalidateAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["po-quotas", tenantId] }),
      qc.invalidateQueries({ queryKey: ["po-quota-calendar", tenantId] }),
      qc.invalidateQueries({ queryKey: ["po-quota-orders", tenantId] }),
      qc.invalidateQueries({ queryKey: ["po-holidays-status", tenantId] }),
      qc.invalidateQueries({ queryKey: ["pos-outlets", tenantId] }),
    ]);
  };

  async function runAction(successText: string, fn: () => Promise<unknown>) {
    setBusy(true); setFeedback(null);
    try {
      await fn();
      await invalidateAll();
      setFeedback({ kind: "success", text: successText });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Gagal memproses aksi kuota PO." });
    } finally { setBusy(false); }
  }

  function openCreate() {
    setEditMode("create"); setEditingQuotaId(null); setEditingUsed(0);
    setFormOutletId(calOutletId || outlets[0]?.id || "");
    setTargetDate(addDaysToIsoDate(todayIso, 1));
    setLimit(String(cal?.daily_po_quota ?? 40));
    setIsClosed(false); setIsUnlimited(Boolean(cal?.po_quota_unlimited));
    setModalOpen(true);
  }

  function openEditFromDay(day: PoQuotaCalendarDay) {
    setEditMode(day.is_override && day.quota_id ? "edit" : "create");
    setEditingQuotaId(day.quota_id ?? null);
    setEditingUsed(day.quota_reserved + day.quota_confirmed);
    setFormOutletId(calOutletId);
    setTargetDate(day.date);
    setLimit(String(day.quota_limit));
    setIsClosed(day.is_closed); setIsUnlimited(day.is_unlimited);
    setModalOpen(true);
  }

  function openEditFromRow(row: PoQuotaRowItem) {
    setEditMode("edit"); setEditingQuotaId(row.id);
    setEditingUsed(row.quota_reserved + row.quota_confirmed);
    setFormOutletId(row.outlet_id); setTargetDate(row.target_date);
    setLimit(String(row.quota_limit)); setIsClosed(row.is_closed); setIsUnlimited(row.is_unlimited);
    setModalOpen(true);
  }

  async function handleSaveQuota(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const numericLimit = Math.max(0, Math.round(Number(limit || 0)));
    if (editMode === "edit" && editingQuotaId) {
      await runAction(`Kuota tanggal ${targetDate} diperbarui.`, async () => {
        await updatePoQuota(auth, editingQuotaId, { quota_limit: numericLimit, is_closed: isClosed, is_unlimited: isUnlimited });
        setModalOpen(false); setInspectedDay(null);
      });
    } else {
      await runAction(`Kuota tanggal ${targetDate} disimpan.`, async () => {
        await upsertPoQuota(auth, { outlet_id: formOutletId, target_date: targetDate, quota_limit: numericLimit, is_closed: isClosed, is_unlimited: isUnlimited });
        setModalOpen(false); setInspectedDay(null);
      });
    }
  }

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola kuota harian Pre-Order." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--on-primary)]">Masuk ke Craftelist →</Link>
      </SurfaceCard>
    );
  }

  const holStatus = holidaysQuery.data?.data;
  const activeDayFresh = inspectedDay ? calDays.find((d) => d.date === inspectedDay.date) ?? inspectedDay : null;

  return (
    <section className={isFullscreen ? "fixed inset-0 z-40 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-4"}>
      <PageHeader
        title="Kuota Harian Pre-Order"
        subtitle="Kalender kapasitas berbobot, aturan libur dinamis tahun berjalan, dan rekonsiliasi pesanan riil."
        backHref="/orders"
        backLabel="Kembali ke Pesanan"
        actions={
          <>
            <button type="button" onClick={() => setIsFullscreen((v) => !v)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]">
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {isFullscreen ? "Keluar" : "Layar Penuh"}
            </button>
            <ActionButton type="button" variant="secondary" onClick={() => setHolidayOpen(true)} className="min-h-10">
              <Calendar className="mr-1.5 inline h-3.5 w-3.5" /> Libur {currentYear}
            </ActionButton>
            {isOwnerOrAdmin ? (
              <>
                <ActionButton type="button" variant="secondary" onClick={() => setBulkOpen(true)} className="min-h-10">Generate Massal</ActionButton>
                <ActionButton type="button" onClick={openCreate} className="min-h-10">+ Atur Kuota</ActionButton>
              </>
            ) : null}
          </>
        }
      />

      {!isFullscreen ? <SalesSubNav /> : null}

      {profileQuery.isError ? <ErrorState message="Gagal memuat timezone profil tenant — tampilan tanggal memakai WIB sementara." onRetry={() => void profileQuery.refetch()} /> : null}
      {outletsQuery.isError ? <ErrorState message="Gagal memuat daftar outlet." onRetry={() => void outletsQuery.refetch()} /> : null}
      {calendarQuery.isError ? <ErrorState message="Gagal memuat kalender kapasitas PO." onRetry={() => void calendarQuery.refetch()} /> : null}
      {quotasQuery.isError ? <ErrorState message="Gagal memuat tabel kuota PO." onRetry={() => void quotasQuery.refetch()} /> : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Outlet Defaults & Holiday/Drift Alert Strips */}
      {cal ? (
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {!activeOutletId && outlets.length > 1 ? (
              <CraftSelect value={calOutletId} onChange={(v) => { setSelectedOutletId(v); setInspectedDay(null); }} className="w-52" options={outlets.map((o) => ({ value: o.id, label: o.name }))} />
            ) : (
              <strong className="text-[var(--text)]">{cal.outlet_name}</strong>
            )}
            <span className="font-mono tabular-nums text-[var(--text-muted)]">
              Default: <strong className="text-[var(--text)]">{cal.po_quota_unlimited ? "∞ Tanpa Batas" : formatQuotaCapacityLabel(cal.daily_po_quota, false, false)}</strong>
            </span>
            <span className="font-mono tabular-nums text-[var(--text-muted)]">Cut-off: <strong className="text-[var(--text)]">{cal.po_cutoff_time || "—"}</strong> · TTL <strong className="text-[var(--text)]">{cal.po_reservation_ttl_minutes}m</strong></span>
            <span className="text-[var(--text-muted)]">Tutup rutin: <strong className="text-[var(--text)]">{formatWeekdayList(cal.closed_weekdays)}</strong></span>
            <StatusBadge label={cal.auto_close_national_holidays ? "Auto-Libur Aktif" : "Libur Manual"} tone={cal.auto_close_national_holidays ? "success" : "neutral"} />
          </div>
          {isOwnerOrAdmin ? (
            <div className="flex gap-2">
              <ActionButton type="button" variant="secondary" onClick={() => setRulesOpen(true)}>Ubah Aturan Default</ActionButton>
              <Link href={`/outlets/${cal.outlet_id}/edit`} className="inline-flex min-h-9 items-center rounded-xl border border-[var(--border)] px-3 font-semibold text-[var(--primary)] hover:bg-[var(--surface-elevated)]">Edit Outlet</Link>
            </div>
          ) : null}
        </SurfaceCard>
      ) : null}

      {holStatus && holStatus.total_holidays === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/45 bg-[var(--warning-bg)] px-4 py-2.5 text-xs text-[var(--warning-fg)]">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Belum ada jadwal hari libur tercatat untuk tahun <strong>{currentYear}</strong>. Tambahkan atau sinkronkan agar deteksi libur akurat.
          </span>
          <ActionButton type="button" variant="secondary" onClick={() => setHolidayOpen(true)}>Kelola Libur {currentYear}</ActionButton>
        </div>
      ) : null}

      {cal && cal.summary.drift_days > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-4 py-2.5 text-xs text-[var(--danger-fg)]">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Terdeteksi selisih counter pada <strong>{cal.summary.drift_days}</strong> tanggal ({cal.summary.total_drift_slots} slot ghost vs pesanan riil).
          </span>
          {isOwnerOrAdmin ? (
            <ActionButton type="button" variant="danger" disabled={busy} onClick={() => void runAction("Counter kuota PO berhasil direkonsiliasi.", () => reconcilePoQuotas(auth, calOutletId))}>
              Rekonsiliasi Sekarang
            </ActionButton>
          ) : null}
        </div>
      ) : null}

      {/* Upcoming-only server-authoritative KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
        <StatCard compact label="Hari Buka" value={cal?.summary.open_days ?? 0} subtitle={`${cal?.summary.closed_days ?? 0} libur/tutup`} tone="neutral" loading={calendarQuery.isLoading} />
        <StatCard compact label="Kapasitas Mendatang" value={cal?.summary.total_capacity ?? 0} subtitle={cal?.summary.unlimited_days ? `${cal.summary.unlimited_days} hari ∞` : `${rangeDays} hari ke depan`} tone="info" loading={calendarQuery.isLoading} />
        <StatCard compact label="Slot Terpakai" value={cal?.summary.total_used ?? 0} subtitle="Sementara + Konfirmasi" tone="warning" loading={calendarQuery.isLoading} />
        <StatCard compact label="Sisa Tersedia" value={cal?.summary.total_available ?? 0} subtitle={`${cal?.summary.full_days ?? 0} hari penuh`} tone={(cal?.summary.total_available ?? 0) > 0 ? "success" : "danger"} loading={calendarQuery.isLoading} />
        <StatCard compact label="Integritas Counter" value={cal?.summary.drift_days ? `${cal.summary.drift_days} Drift` : "Sinkron"} subtitle={cal?.summary.drift_days ? `${cal.summary.total_drift_slots} selisih` : "Cocok dgn order riil"} tone={cal?.summary.drift_days ? "danger" : "success"} loading={calendarQuery.isLoading} />
      </div>

      {calDays.length > 0 ? <PoQuotaCapacityChart days={calDays} onSelectDate={setInspectedDay} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs">
          {(["calendar", "table"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setViewMode(m)} className={`min-h-8 rounded-lg px-3.5 font-semibold transition ${viewMode === m ? "bg-[var(--primary)] text-[var(--on-primary)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"}`}>
              {m === "calendar" ? "Kalender Kapasitas" : "Tabel Override DB"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {viewMode === "calendar" ? CALENDAR_RANGE_OPTIONS.map((d) => (
            <button key={d} type="button" onClick={() => setRangeDays(d)} className={`min-h-8 rounded-lg border px-2.5 font-mono font-semibold ${rangeDays === d ? "border-[var(--primary)] bg-[var(--primary)]/12 text-[var(--primary)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"}`}>{d} Hr</button>
          )) : (
            <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-medium text-[var(--text)]">
              <input type="checkbox" checked={showPast} onChange={(e) => { setShowPast(e.target.checked); setPage(1); }} className="h-3.5 w-3.5 accent-[var(--primary)]" />
              Riwayat lampau
            </label>
          )}
        </div>
      </div>

      {viewMode === "calendar" ? (
        <PoQuotaCalendarGrid days={calDays} todayIso={todayIso} selectedDate={activeDayFresh?.date ?? null} onSelectDay={setInspectedDay} />
      ) : (
        <div className="space-y-3">
          <CraftTable<PoQuotaRowItem>
            tableId="tenant-po-quotas" tier="enterprise" language="id" data={rows} isLoading={quotasQuery.isLoading}
            filterChips={tableChips} searchPlaceholder="Cari tanggal atau nama outlet..."
            emptyMessage="Belum ada override kuota DB. Tanggal lainnya mengikuti default outlet."
            onRefresh={() => void invalidateAll()} defaultSort={{ key: "target_date", direction: "asc" }}
            columns={[
              { key: "target_date", label_id: "Tanggal", label_en: "Target Date", sortable: true, render: (_v, r) => <div className="flex items-center gap-2"><span className="font-mono text-xs font-semibold tabular-nums">{r.target_date}</span>{r.is_closed ? <StatusBadge label="Libur" tone="danger" dot /> : r.is_unlimited ? <StatusBadge label="∞ Bebas" tone="info" /> : null}</div> },
              { key: "outlet_name", label_id: "Outlet", label_en: "Outlet", sortable: true },
              {
                key: "quota_limit", label_id: "Kapasitas Terpakai", label_en: "Utilization", sortable: true,
                render: (_v, r) => {
                  const used = r.quota_reserved + r.quota_confirmed;
                  const pct = r.is_closed ? 100 : r.is_unlimited ? 0 : r.quota_limit > 0 ? Math.min(100, Math.round((used / r.quota_limit) * 100)) : 100;
                  const tone = r.is_closed || pct >= 100 ? "bg-[var(--danger)]" : r.is_unlimited ? "bg-[var(--info)]" : pct >= 70 ? "bg-[var(--warning)]" : "bg-[var(--success)]";
                  return <div className="w-36 space-y-1"><div className="flex justify-between font-mono text-[10px] tabular-nums"><span>{r.is_unlimited ? `${used}/∞` : `${used}/${r.quota_limit}`}</span><span>{r.is_unlimited ? "∞" : `${pct}%`}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-elevated)]"><div className={`h-full rounded-full ${tone}`} style={{ width: `${r.is_unlimited ? 100 : pct}%` }} /></div></div>;
                },
              },
              { key: "quota_reserved", label_id: "Sementara", label_en: "Reserved", sortable: true, align: "right" as const },
              { key: "quota_confirmed", label_id: "Terkonfirmasi", label_en: "Confirmed", sortable: true, align: "right" as const },
              { key: "quota_available", label_id: "Sisa", label_en: "Available", sortable: true, align: "right" as const, render: (_v, r) => <span className={`font-mono font-bold tabular-nums ${r.is_closed ? "text-[var(--danger-fg)]" : r.is_unlimited ? "text-[var(--info-fg)]" : "text-[var(--primary)]"}`}>{r.is_closed ? "0" : r.is_unlimited ? "∞" : String(r.quota_available)}</span> },
            ]}
            actions={(row) => (
              <RowActions
                onView={() => {
                  const found = calDays.find((d) => d.date === row.target_date && row.outlet_id === calOutletId);
                  if (found) setInspectedDay(found);
                  else {
                    setInspectedDay({
                      quota_id: row.id, date: row.target_date, weekday: 1, status: row.is_closed ? "CLOSED" : row.is_unlimited ? "UNLIMITED" : row.quota_available > 0 ? "AVAILABLE" : "FULL",
                      is_override: true, is_closed: row.is_closed, is_unlimited: row.is_unlimited, is_recurring_closed: false, closed_by_holiday: false,
                      quota_limit: row.quota_limit, quota_reserved: row.quota_reserved, quota_confirmed: row.quota_confirmed, quota_available: row.quota_available,
                      actual_reserved: row.quota_reserved, actual_confirmed: row.quota_confirmed, has_drift: false,
                    });
                  }
                }}
                viewLabel="Lihat pesanan & inspektur tanggal"
                onEdit={isOwnerOrAdmin ? () => openEditFromRow(row) : undefined}
                editDisabled={row.target_date < todayIso}
                onDelete={isOwnerOrAdmin && row.target_date >= todayIso && row.quota_reserved + row.quota_confirmed === 0 ? () => setResetTarget({ id: row.id, date: row.target_date }) : undefined}
                deleteLabel="Reset override ke default outlet"
                overflowItems={isOwnerOrAdmin && row.target_date >= todayIso ? [{ id: "toggle-closed", label: row.is_closed ? "Buka Kembali Tanggal" : "Tandai Libur / Tutup PO", danger: !row.is_closed, disabled: busy, onSelect: () => { if (!row.is_closed && row.quota_reserved + row.quota_confirmed > 0) setCloseConfirmRow(row); else void runAction("Status tanggal diperbarui.", () => updatePoQuota(auth, row.id, { is_closed: !row.is_closed })); } }] : []}
              />
            )}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="tabular-nums">Total <strong className="text-[var(--text)]">{totalCount}</strong> override · Halaman <strong className="text-[var(--text)]">{page}</strong> / {totalPages}</span>
            <div className="flex gap-2">
              <ActionButton type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</ActionButton>
              <ActionButton type="button" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Berikutnya</ActionButton>
            </div>
          </div>
        </div>
      )}

      <PoQuotaDayDrawer
        auth={auth} tenantId={tenantId} outletId={calOutletId} outletName={cal?.outlet_name ?? ""}
        day={activeDayFresh} todayIso={todayIso} canEdit={isOwnerOrAdmin} busy={busy}
        onClose={() => setInspectedDay(null)} onEdit={openEditFromDay}
        onToggleClosed={(d) => void runAction(d.is_closed ? `PO tanggal ${d.date} dibuka.` : `PO tanggal ${d.date} ditutup.`, () => d.is_override && d.quota_id ? updatePoQuota(auth, d.quota_id, { is_closed: !d.is_closed }) : upsertPoQuota(auth, { outlet_id: calOutletId, target_date: d.date, quota_limit: d.quota_limit, is_closed: !d.is_closed, is_unlimited: d.is_unlimited }))}
        onResetOverride={(id, date) => void runAction(`Override ${date} direset ke default outlet.`, async () => { await deletePoQuota(auth, id); setInspectedDay(null); })}
        onReconcile={() => void runAction("Counter kuota PO direkonsiliasi.", () => reconcilePoQuotas(auth, calOutletId))}
      />

      <DetailDrawer open={modalOpen} onClose={() => setModalOpen(false)} variant="modal" maxWidthClass="max-w-md" title={editMode === "edit" ? `Edit Kuota ${targetDate}` : "Atur Kuota Harian PO"} subtitle={editMode === "edit" ? "Outlet dan tanggal dikunci agar tidak menimpa baris lain." : "Buat atau perbarui override kapasitas tanggal tertentu."}>
        <form onSubmit={handleSaveQuota} className="space-y-3 text-xs">
          {editMode === "edit" ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-2.5 font-mono">
              <p><span className="font-sans text-[var(--text-muted)]">Outlet:</span> <strong>{outletMap.get(formOutletId) ?? formOutletId}</strong></p>
              <p><span className="font-sans text-[var(--text-muted)]">Tanggal:</span> <strong>{targetDate}</strong> · Terpakai: {editingUsed}</p>
            </div>
          ) : (
            <>
              <CraftSelect id="po-quota-outlet" label="Outlet" value={formOutletId} onChange={setFormOutletId} options={outlets.map((o) => ({ value: o.id, label: o.name }))} />
              <div className="space-y-1"><label htmlFor="po-quota-date" className="block font-semibold text-[var(--text)]">Tanggal Target *</label><CraftDateInput id="po-quota-date" ariaLabel="Tanggal Target" value={targetDate} min={todayIso} allowClear={false} required onChange={setTargetDate} /></div>
            </>
          )}
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--text)]"><input type="checkbox" checked={isUnlimited} disabled={isClosed} onChange={(e) => setIsUnlimited(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> Kuota Tanpa Batas (∞)</label>
          {!isUnlimited && !isClosed ? (
            <label htmlFor="po-quota-limit" className="block space-y-1"><span className="font-semibold text-[var(--text)]">Batas Kuota (Unit, 0 = Tutup) *</span><FormattedNumberInput id="po-quota-limit" allowDecimal={false} required value={limit} onValueChange={setLimit} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums" /></label>
          ) : null}
          <label className="flex cursor-pointer items-center gap-2 text-[var(--text)]"><input type="checkbox" checked={isClosed} onChange={(e) => setIsClosed(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> Tutup tanggal ini untuk pesanan PO baru (Libur)</label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>Batal</ActionButton>
            <ActionButton type="submit" disabled={busy || !formOutletId}>{busy ? "Menyimpan..." : "Simpan Kuota"}</ActionButton>
          </div>
        </form>
      </DetailDrawer>

      <PoQuotaBulkModal open={bulkOpen} outlets={outlets} defaultOutletId={calOutletId} todayIso={todayIso} busy={busy} onClose={() => setBulkOpen(false)}
        onSubmit={(payload) => void runAction("Generator massal kuota PO selesai.", async () => {
          const res = await bulkUpsertPoQuotas(auth, payload);
          setBulkOpen(false);
          setFeedback({ kind: "success", text: `Selesai: ${res.data.affected_count} hari buka, ${res.data.closed_count} ditandai libur, ${res.data.skipped_count} dilewati.` });
        })} />

      <PoQuotaHolidayModal open={holidayOpen} status={holStatus} year={currentYear} todayIso={todayIso} busy={busy} onClose={() => setHolidayOpen(false)}
        onSyncFeed={() => void runAction("Sinkronisasi libur nasional selesai.", () => syncHolidaysFromEnvFeed(auth, currentYear))}
        onImportEntries={(entries) => void runAction("Hari libur ditambahkan.", () => importTenantHolidays(auth, entries))}
        onCloseUpcomingHolidays={(dates) => void runAction(`${dates.length} hari libur ditutup untuk PO baru.`, async () => {
          for (const d of dates) { await upsertPoQuota(auth, { outlet_id: calOutletId, target_date: d, quota_limit: 0, is_closed: true, is_unlimited: false }); }
          setHolidayOpen(false);
        })} />

      <PoQuotaOutletRulesModal open={rulesOpen} calendar={cal} busy={busy} onClose={() => setRulesOpen(false)}
        onSave={(payload) => void runAction("Aturan default PO outlet disimpan.", async () => { await updateOutlet(auth, calOutletId, payload); setRulesOpen(false); })} />

      <ConfirmDialog open={Boolean(resetTarget)} title="Reset Override Kuota?" description={`Jadwal kustom tanggal ${resetTarget?.date ?? ""} akan dihapus dan kembali mengikuti default outlet.`} confirmLabel="Reset ke Default" onCancel={() => setResetTarget(null)} onConfirm={() => { const t = resetTarget; setResetTarget(null); if (t) void runAction(`Override ${t.date} direset.`, () => deletePoQuota(auth, t.id)); }} />
      <ConfirmDialog open={Boolean(closeConfirmRow)} danger title="Tutup Tanggal Berisi Pesanan?" description={`Tanggal ${closeConfirmRow?.target_date ?? ""} masih dipakai pesanan aktif. Penutupan hanya memblokir PO baru.`} confirmLabel="Ya, Tutup PO" onCancel={() => setCloseConfirmRow(null)} onConfirm={() => { const r = closeConfirmRow; setCloseConfirmRow(null); if (r) void runAction(`Tanggal ${r.target_date} ditutup.`, () => updatePoQuota(auth, r.id, { is_closed: true })); }} />
    </section>
  );
}
