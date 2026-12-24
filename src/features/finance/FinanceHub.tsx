"use client";

import { useState } from "react";
import { CapexTab } from "./CapexTab";
import { CashLedgerTab } from "./CashLedgerTab";
import { PnlReportTab } from "./PnlReportTab";

export function FinanceHub() {
  const [tab, setTab] = useState<"pnl" | "ledger" | "capex">("pnl");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-espresso-ink)]">
          Keuangan, Laba Rugi &amp; CapEx
        </h1>
        <p className="mt-1 text-sm text-[var(--color-espresso-muted)]">
          Buku arus kas terpisah BISNIS vs PRIBADI (SP-07), Laba Rugi Dual-Costing (PRD-F-13), dan pelacakan investasi CapEx / ROI Payback (PRD-F-18).
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--color-border-subtle)]">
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
        <button
          type="button"
          onClick={() => setTab("capex")}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
            tab === "capex"
              ? "border-[var(--color-oven-terracotta)] text-[var(--color-oven-terracotta)]"
              : "border-transparent text-[var(--color-espresso-muted)] hover:text-[var(--color-espresso-ink)]"
          }`}
        >
          Investasi CapEx &amp; ROI
        </button>
      </div>

      {tab === "pnl" ? <PnlReportTab /> : tab === "ledger" ? <CashLedgerTab /> : <CapexTab />}
    </div>
  );
}
