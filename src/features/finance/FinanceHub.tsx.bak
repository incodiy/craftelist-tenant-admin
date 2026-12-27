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
          Kelola arus kas terpisah antara bisnis dan pribadi, laporan Laba Rugi, serta pelacakan investasi aset dan balik modal.
        </p>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-1">
        {[
          { id: "pnl" as const, label: "Laporan Laba Rugi" },
          { id: "ledger" as const, label: "Buku Kas (Bisnis & Pribadi)" },
          { id: "capex" as const, label: "Investasi Aset & ROI" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === item.id
                ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                : "text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "pnl" ? <PnlReportTab /> : tab === "ledger" ? <CashLedgerTab /> : <CapexTab />}
    </div>
  );
}
