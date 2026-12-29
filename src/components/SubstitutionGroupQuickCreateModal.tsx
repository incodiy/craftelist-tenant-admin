"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { ActionButton, SurfaceCard, X } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { buildSubstitutionGroupCode } from "@/lib/number-format";
import {
  createSubstitutionGroup,
  type SubstitutionGroupDto,
} from "@/lib/product-studio-api";

interface SubstitutionGroupQuickCreateModalProps {
  open: boolean;
  auth: TenantAuthOptions;
  onClose: () => void;
  onCreated: (group: SubstitutionGroupDto) => void;
}

/**
 * Reusable inline modal to create a Master Substitution Group without leaving
 * the Catalog Item form or Product Studio Tab 2 (preserves unsaved drafts).
 */
export function SubstitutionGroupQuickCreateModal({
  open,
  auth,
  onClose,
  onCreated,
}: SubstitutionGroupQuickCreateModalProps) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [codeManual, setCodeManual] = useState(false);
  const [description, setDescription] = useState("");
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setName("");
      setCode("");
      setCodeManual(false);
      setDescription("");
      setErrMsg(null);
    }
  }, [open]);

  const createMut = useMutation({
    mutationFn: () => {
      const cleanName = name.trim();
      const cleanCode = (codeManual ? code : buildSubstitutionGroupCode(cleanName)).trim();
      if (!cleanName) throw new Error("Nama grup substitusi wajib diisi.");
      if (!cleanCode) throw new Error("Kode grup substitusi tidak valid.");
      return createSubstitutionGroup(auth, {
        name: cleanName,
        code: cleanCode,
        description: description.trim() || null,
        is_active: true,
      });
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "substitution-groups"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "masters", auth.tenantId, "substitution-groups"] });
      if (res?.data) {
        onCreated(res.data);
      }
      onClose();
    },
    onError: (err) => {
      setErrMsg(err instanceof Error ? err.message : "Gagal membuat grup substitusi.");
    },
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sg-quick-create-title"
    >
      <SurfaceCard className="w-full max-w-md space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="sg-quick-create-title" className="text-base font-bold text-[var(--text)]">
              Buat Grup Substitusi Baru
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Langsung tersimpan ke Master Data dan terpilih otomatis tanpa menghapus draft Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setErrMsg(null);
            createMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="space-y-1.5">
            <label htmlFor="sg-qc-name" className="block text-xs font-semibold text-[var(--text)]">
              Nama Grup <span className="text-[var(--danger-fg)]">*</span>
            </label>
            <input
              id="sg-qc-name"
              value={name}
              autoFocus
              onChange={(e) => {
                const next = e.target.value;
                setName(next);
                if (!codeManual) setCode(buildSubstitutionGroupCode(next));
              }}
              placeholder="Contoh: Dark Chocolate Compound"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sg-qc-code" className="block text-xs font-semibold text-[var(--text)]">
              Kode Referensi (otomatis)
            </label>
            <input
              id="sg-qc-code"
              value={code}
              onChange={(e) => {
                setCodeManual(true);
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "_"));
              }}
              placeholder="DARK_CHOCOLATE_COMPOUND"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 font-mono text-xs text-[var(--text-muted)] focus:border-[var(--primary)] focus:text-[var(--text)] focus:outline-none"
            />
            <p className="text-[11px] text-[var(--text-muted)]">
              Hanya dipakai sebagai pengenal unik di database. Di layar aplikasi selalu tampil Nama Grup.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sg-qc-desc" className="block text-xs font-semibold text-[var(--text)]">
              Catatan Penggunaan (opsional)
            </label>
            <input
              id="sg-qc-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mis. Alternatif merek DCC untuk brownies & ganache"
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          {errMsg ? (
            <p className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)]/50 px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
              {errMsg}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-9 items-center rounded-xl border border-[var(--border)] px-3.5 text-xs font-semibold hover:bg-[var(--surface-elevated)]"
            >
              Batal
            </button>
            <ActionButton type="submit" disabled={createMut.isPending} className="min-h-9 px-4 text-xs">
              {createMut.isPending ? "Menyimpan..." : "Simpan & Pilih"}
            </ActionButton>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}
