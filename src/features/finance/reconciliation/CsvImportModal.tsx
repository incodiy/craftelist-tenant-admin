"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActionButton,
  DetailDrawer,
  ErrorState,
  formatIdr,
  StatusBadge,
  Upload,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  previewSettlementCsv,
  type CsvPreviewRowDto,
  type CsvSettlementPreviewDto,
} from "@/lib/gateway-recon-api";
import { itemKindMeta } from "@/lib/gateway-recon-utils";

const SAMPLE_HEADER = "provider_ref,item_kind,gross_amount,fee_amount,ppn_fee_amount,memo\n";

export function CsvImportModal({
  auth,
  open,
  onClose,
  onApplyRows,
}: {
  auth: TenantAuthOptions;
  open: boolean;
  onClose: () => void;
  onApplyRows: (rows: CsvPreviewRowDto[]) => void;
}) {
  const [csvText, setCsvText] = useState("");
  const [preview, setPreview] = useState<CsvSettlementPreviewDto | null>(null);

  const mut = useMutation({
    mutationFn: () => previewSettlementCsv(auth, csvText),
    onSuccess: (r) => setPreview(r.data),
  });

  async function handleFile(file: File | null) {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setPreview(null);
  }

  const validRows = (preview?.rows ?? []).filter((r) => r.status !== "ERROR");

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title="Impor Pratinjau CSV Rekening Koran Gateway"
      subtitle="Sistem akan mem-parsing CSV RFC-4180 dan otomatis mencocokkan provider_ref atau order_no ke transaksi online yang belum cair."
      footer={
        <>
          {validRows.length > 0 ? (
            <ActionButton
              type="button"
              onClick={() => {
                onApplyRows(validRows);
                onClose();
              }}
            >
              Terapkan {validRows.length} Baris Valid
            </ActionButton>
          ) : null}
          <ActionButton type="button" variant="secondary" onClick={onClose}>Tutup</ActionButton>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs">
          <div>
            <p className="font-semibold text-[var(--text)]">Kolom CSV yang didukung (pemisah `,` atau `;`)</p>
            <p className="font-mono text-[10px] text-[var(--text-muted)]">
              provider_ref, item_kind, gross_amount, fee_amount, ppn_fee_amount, memo
            </p>
          </div>
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-semibold text-[var(--text)] hover:border-[var(--primary)]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Pilih File CSV
            {/* allow-native-file-input: local text/csv parser preview (not media upload) */}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => { setCsvText(e.target.value); setPreview(null); }}
          placeholder={`${SAMPLE_HEADER}MT-TX-SEED-002,PAYMENT,245000,1715,189,QRIS Dinamis`}
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 font-mono text-xs"
        />

        <div className="flex justify-end">
          <ActionButton
            type="button"
            disabled={!csvText.trim() || mut.isPending}
            onClick={() => mut.mutate()}
          >
            {mut.isPending ? "Memproses CSV..." : "Proses & Cocokkan Otomatis"}
          </ActionButton>
        </div>

        {mut.isError ? <ErrorState message={mut.error.message} onRetry={() => mut.mutate()} /> : null}

        {preview ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <StatusBadge label={`Total: ${preview.total_rows}`} tone="neutral" />
              <StatusBadge label={`Cocok: ${preview.matched_rows}`} tone="success" />
              <StatusBadge label={`Belum Cocok: ${preview.unmatched_rows}`} tone="warning" />
              <StatusBadge label={`Galat: ${preview.error_rows}`} tone={preview.error_rows > 0 ? "danger" : "neutral"} />
            </div>
            <div className="max-h-72 divide-y divide-[var(--border)] overflow-y-auto rounded-xl border border-[var(--border)]">
              {preview.rows.map((r) => {
                const km = itemKindMeta(r.item_kind);
                return (
                  <div key={`${r.line_no}-${r.reference_code}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">Brs {r.line_no}</span>
                        <StatusBadge
                          label={r.status === "MATCHED" ? "Cocok" : r.status === "ERROR" ? "Galat" : "Manual"}
                          tone={r.status === "MATCHED" ? "success" : r.status === "ERROR" ? "danger" : "warning"}
                        />
                        <StatusBadge label={km.label} tone={km.tone} />
                        <span className="font-mono text-[11px] font-semibold">{(r.matched_order_no ?? r.reference_code) || "—"}</span>
                      </div>
                      {r.error ? <p className="text-[11px] text-[var(--danger-fg)]">{r.error}</p> : null}
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="font-bold">{formatIdr(r.gross_amount)}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">MDR {formatIdr(r.fee_amount)} · PPN {formatIdr(r.ppn_fee_amount)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </DetailDrawer>
  );
}
