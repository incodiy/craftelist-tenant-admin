"use client";

import {
  CraftDateInput,
  CraftSelect,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  X,
} from "@craftelist/ui/primitives";

export type OrdersViewMode = "table" | "board";

export interface OrdersFilterBarProps {
  search: string;
  onSearchChange: (v: string) => void;
  orderType: string;
  onOrderTypeChange: (v: string) => void;
  fulfillmentType: string;
  onFulfillmentTypeChange: (v: string) => void;
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  dateFrom: string;
  onDateFromChange: (v: string) => void;
  dateTo: string;
  onDateToChange: (v: string) => void;
  outstandingOnly: boolean;
  onOutstandingOnlyChange: (v: boolean) => void;
  viewMode: OrdersViewMode;
  onViewModeChange: (m: OrdersViewMode) => void;
  autoRefresh: boolean;
  onAutoRefreshChange: (v: boolean) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  lastSyncedLabel: string;
  hasActiveFilters: boolean;
  onResetAll: () => void;
}

export function OrdersFilterBar(p: OrdersFilterBarProps) {
  return (
    <div className="sticky top-2 z-20 space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 shadow-sm backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[210px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={p.search}
            onChange={(e) => p.onSearchChange(e.target.value)}
            placeholder="Cari no. order, antrean, pelanggan, HP, atau SKU..."
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] pl-9 pr-3 text-xs text-[var(--text)] outline-none focus:border-[var(--primary)]"
          />
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5 text-xs">
          {(["table", "board"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => p.onViewModeChange(m)}
              className={`min-h-8 rounded-lg px-3 font-semibold transition ${
                p.viewMode === m
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {m === "table" ? "Tabel" : "Papan PO"}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => p.onAutoRefreshChange(!p.autoRefresh)}
          title="Muat ulang otomatis setiap 30 detik"
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
            p.autoRefresh
              ? "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
              : "border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text-muted)]"
          }`}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${p.autoRefresh ? "animate-spin" : ""}`} style={{ animationDuration: "6s" }} />
          Auto 30d
        </button>

        <button
          type="button"
          onClick={p.onToggleFullscreen}
          title={p.isFullscreen ? "Keluar layar penuh (Esc)" : "Mode layar penuh"}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]"
        >
          {p.isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{p.isFullscreen ? "Keluar" : "Layar Penuh"}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <CraftSelect
          value={p.orderType}
          onChange={p.onOrderTypeChange}
          className="w-36"
          options={[
            { value: "", label: "Semua Tipe" },
            { value: "WALK_IN", label: "Walk-In" },
            { value: "PRE_ORDER", label: "Pre-Order" },
          ]}
        />
        <CraftSelect
          value={p.fulfillmentType}
          onChange={p.onFulfillmentTypeChange}
          className="w-40"
          options={[
            { value: "", label: "Semua Layanan" },
            { value: "PICKUP", label: "Ambil di Toko" },
            { value: "DELIVERY", label: "Antar / Kurir" },
          ]}
        />
        <CraftSelect
          value={p.statusFilter}
          onChange={p.onStatusFilterChange}
          className="w-44"
          options={[
            { value: "", label: "Semua Status" },
            { value: "PENDING_PAYMENT", label: "Menunggu Bayar" },
            { value: "AWAITING_VERIFICATION", label: "Menunggu Verifikasi" },
            { value: "CONFIRMED", label: "Dikonfirmasi" },
            { value: "IN_PRODUCTION", label: "Produksi" },
            { value: "READY", label: "Siap Ambil" },
            { value: "COMPLETED", label: "Selesai" },
            { value: "VOIDED", label: "Dibatalkan" },
            { value: "REFUNDED", label: "Refund" },
            { value: "EXPIRED", label: "Kedaluwarsa" },
          ]}
        />
        <div className="w-36">
          <CraftDateInput ariaLabel="Dari tanggal" value={p.dateFrom} allowClear onChange={p.onDateFromChange} />
        </div>
        <div className="w-36">
          <CraftDateInput ariaLabel="Sampai tanggal" value={p.dateTo} allowClear onChange={p.onDateToChange} />
        </div>
        <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 font-semibold text-[var(--text)]">
          <input
            type="checkbox"
            checked={p.outstandingOnly}
            onChange={(e) => p.onOutstandingOnlyChange(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[var(--primary)]"
          />
          Piutang Saja
        </label>
        {p.hasActiveFilters ? (
          <button
            type="button"
            onClick={p.onResetAll}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[var(--danger)]/35 px-2.5 font-semibold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
          >
            <X className="h-3.5 w-3.5" /> Reset
          </button>
        ) : null}
        <span className="ml-auto font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
          Sinkron: {p.lastSyncedLabel}
        </span>
      </div>
    </div>
  );
}
