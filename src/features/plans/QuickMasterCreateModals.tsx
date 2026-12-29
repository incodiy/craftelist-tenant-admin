"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ActionButton, CraftSelect, SurfaceCard, X } from "@craftelist/ui/primitives";
import { tenantRequest, type TenantAuthOptions } from "@/lib/api-client";
import type { MasterRefItem } from "@/lib/f3-api";
import { createMasterRecord } from "@/lib/masters-api";
import { buildSubstitutionGroupCode, formatFriendlyUnitLabel } from "@/lib/number-format";
import { sanitizeDecimalInput, zeroSelectInputProps } from "./plan-helpers";

interface QuickModalProps {
  open: boolean;
  auth: TenantAuthOptions;
  onClose: () => void;
  onCreated?: (id: string) => void;
}

export function QuickSupplierCreateModal({ open, auth, onClose, onCreated }: QuickModalProps) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error("Nama pemasok wajib diisi.");
      const finalCode = (code.trim() || buildSubstitutionGroupCode(name)).slice(0, 30);
      return createMasterRecord(auth, "suppliers", {
        code: finalCode,
        name: name.trim(),
        phone: phone.trim() || null,
        default_payment_terms_days: 0,
      });
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "masters", auth.tenantId, "suppliers"] });
      setName("");
      setCode("");
      setPhone("");
      setErr(null);
      if (res?.data?.id && onCreated) onCreated(String(res.data.id));
      onClose();
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Gagal menambah pemasok."),
  });

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <SurfaceCard className="w-full max-w-md space-y-3 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--text)]">Tambah Pemasok Baru</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg border border-[var(--border)] p-1 text-[var(--text-muted)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); e.stopPropagation(); setErr(null); mut.mutate(); }} className="space-y-2.5">
          <input value={name} onChange={(e) => { setName(e.target.value); if (!code) setCode(buildSubstitutionGroupCode(e.target.value).slice(0, 20)); }} placeholder="Nama pemasok (mis. Toko Bahan Kue Jaya)" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs" />
          <div className="grid grid-cols-2 gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Kode (otomatis)" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="No. HP (opsional)" className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs" />
          </div>
          {err ? <p className="text-xs text-[var(--danger-fg)]">{err}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="min-h-8 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold">Batal</button>
            <ActionButton type="submit" disabled={mut.isPending} className="min-h-8 px-3 text-xs">{mut.isPending ? "Menyimpan..." : "Simpan"}</ActionButton>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}

export function QuickUnitConversionModal({ open, auth, onClose, onCreated }: QuickModalProps) {
  const qc = useQueryClient();
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [factor, setFactor] = useState("1000");
  const [err, setErr] = useState<string | null>(null);

  const unitsQ = useQuery({
    queryKey: ["tenant", "masters", "units", auth.tenantId],
    queryFn: () => tenantRequest<MasterRefItem[]>("/masters/units?page=1&per_page=100", { method: "GET" }, auth),
    enabled: open && Boolean(auth.token && auth.tenantId),
  });

  const mut = useMutation({
    mutationFn: () => {
      if (!fromId || !toId || fromId === toId) throw new Error("Pilih dua satuan yang berbeda.");
      if (!factor.trim() || Number(factor) <= 0) throw new Error("Faktor konversi wajib > 0.");
      return createMasterRecord(auth, "unit-conversions", {
        from_unit_id: fromId,
        to_unit_id: toId,
        factor: factor.trim(),
      });
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "price-intel"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "masters", auth.tenantId, "unit-conversions"] });
      setErr(null);
      if (res?.data?.id && onCreated) onCreated(String(res.data.id));
      onClose();
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Gagal menyimpan konversi."),
  });

  if (!open) return null;
  const opts = (unitsQ.data?.data ?? []).map((u) => ({
    value: u.id,
    label: formatFriendlyUnitLabel(u.code, u.name),
  }));
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <SurfaceCard className="w-full max-w-md space-y-3 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--text)]">Atur Konversi Satuan</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg border border-[var(--border)] p-1 text-[var(--text-muted)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">Contoh: <strong>1 Kilogram = 1000 Gram</strong> → Dari: Kilogram, Ke: Gram, Faktor: 1000.</p>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); e.stopPropagation(); setErr(null); mut.mutate(); }} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <CraftSelect label="Dari Satuan" value={fromId} onChange={setFromId} placeholder="Pilih..." options={opts} />
            <CraftSelect label="Ke Satuan" value={toId} onChange={setToId} placeholder="Pilih..." options={opts} />
          </div>
          <label className="block space-y-1 text-[11px] font-semibold">
            <span>Faktor (1 Dari = ? Ke)</span>
            <input inputMode="decimal" value={factor} {...zeroSelectInputProps} onChange={(e) => setFactor(sanitizeDecimalInput(e.target.value))} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums" />
          </label>
          {err ? <p className="text-xs text-[var(--danger-fg)]">{err}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="min-h-8 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold">Batal</button>
            <ActionButton type="submit" disabled={mut.isPending} className="min-h-8 px-3 text-xs">{mut.isPending ? "Menyimpan..." : "Simpan"}</ActionButton>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}
