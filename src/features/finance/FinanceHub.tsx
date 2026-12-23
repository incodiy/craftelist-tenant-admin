"use client";

import { useState } from "react";
import { CashLedgerTab } from "./CashLedgerTab";
import { PnlReportTab } from "./PnlReportTab";

export function FinanceHub() {
  const [tab, setTab] = useState<"pnl" | "ledger">("pnl");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-espresso-ink)]">
          Keuangan &amp; Laba Rugi
        </h1>
        <p className="mt-1 text-sm text-[var(--color-espresso-muted)]">
          Buku arus kas terpisah BISNIS vs PRIBADI (SP-07) dan Laporan Laba Rugi Dual-Costing bebas double-counting (PRD-F-13).
        </p>
      </div>

      <div className="flex gap-2 border-b border-[var(--color-border-subtle)]">
        <button
          type="button"
          onClick={() => setTab("pnl")}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
            tab === "pnl"
              ? "border-[var(--color-oven-terracotta)] text-[var(--color-oven-terracotta)]"
              : "border-transparent text-[var(--color-espresso-muted)] hover:text-[var(--color-espresso-ink)]"
          }`}
        >
          Laporan Laba Rugi (P&amp;L)
        </button>
        <button
          type="button"
          onClick={() => setTab("ledger")}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
            tab === "ledger"
              ? "border-[var(--color-oven-terracotta)] text-[var(--color-oven-terracotta)]"
              : "border-transparent text-[var(--color-espresso-muted)] hover:text-[var(--color-espresso-ink)]"
          }`}
        >
          Buku Kas (BISNIS / PRIBADI)
        </button>
      </div>

      {tab === "pnl" ? <PnlReportTab /> : <CashLedgerTab />}
    </div>
  );
}
