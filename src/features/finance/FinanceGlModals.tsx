"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftSelect,
  DetailDrawer,
} from "@craftelist/ui/primitives";
import {
  createCoaAccount,
  updateCoaAccount,
  upsertMappingRule,
  type AccountMappingRuleDto,
  type ChartOfAccountDto,
} from "@/lib/finance-gl-api";
import { glAccountTypeLabel, glEventLabel } from "@/lib/gl-utils";
import type { TenantAuthOptions } from "@/lib/api-client";

export function CoaFormModal({
  auth,
  open,
  editing,
  accounts,
  onClose,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  open: boolean;
  editing: ChartOfAccountDto | null;
  accounts: ChartOfAccountDto[];
  onClose: () => void;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState("EXPENSE");
  const [normalBalance, setNormalBalance] = useState("DEBIT");
  const [parentId, setParentId] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setCode(editing.code);
      setName(editing.name);
      setAccountType(editing.account_type);
      setNormalBalance(editing.normal_balance);
      setParentId(editing.parent_id ?? "");
      setIsActive(editing.is_active);
    } else {
      setCode("");
      setName("");
      setAccountType("EXPENSE");
      setNormalBalance("DEBIT");
      setParentId("");
      setIsActive(true);
    }
  }, [open, editing]);

  const mut = useMutation({
    mutationFn: async (): Promise<void> => {
      if (editing) {
        await updateCoaAccount(auth, editing.id, {
          name: name.trim(),
          parent_id: parentId || null,
          clear_parent: !parentId,
          is_active: editing.is_system_account ? undefined : isActive,
        });
      } else {
        await createCoaAccount(auth, {
          code: code.trim(),
          name: name.trim(),
          account_type: accountType,
          normal_balance: normalBalance,
          parent_id: parentId || null,
        });
      }
    },
    onSuccess: () => {
      onFeedback({
        kind: "success",
        text: editing ? "Akun CoA berhasil diperbarui." : "Akun CoA kustom ditambahkan.",
      });
      void qc.invalidateQueries({ queryKey: ["fin-gl", "coa"] });
      void qc.invalidateQueries({ queryKey: ["fin-gl", "tb"] });
      onClose();
    },
    onError: (e) =>
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan akun CoA." }),
  });

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]";
  const parentOpts = [
    { value: "", label: "Tanpa Akun Induk" },
    ...accounts
      .filter((a) => !editing || a.id !== editing.id)
      .map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` })),
  ];

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={editing ? `Edit Akun ${editing.code}` : "Tambah Akun CoA Kustom"}
      subtitle={
        editing?.is_system_account
          ? "Akun sistem bawaan: hanya nama tampilan & induk yang dapat disesuaikan."
          : "Akun kustom bebas dinonaktifkan selama belum memiliki mutasi jurnal."
      }
    >
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); mut.mutate(); }} className="space-y-3">
        {!editing ? (
          <label className="block space-y-1 text-xs font-semibold">
            <span>Kode Akun *</span>
            <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="5290" className={`${inputCls} font-mono`} />
          </label>
        ) : null}
        <label className="block space-y-1 text-xs font-semibold">
          <span>Nama Akun *</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Biaya Kemasan Khusus" className={inputCls} />
        </label>
        {!editing ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <CraftSelect
              id="coa-type"
              label="Tipe Akun"
              value={accountType}
              onChange={setAccountType}
              options={[
                { value: "ASSET", label: glAccountTypeLabel("ASSET") },
                { value: "LIABILITY", label: glAccountTypeLabel("LIABILITY") },
                { value: "EQUITY", label: glAccountTypeLabel("EQUITY") },
                { value: "REVENUE", label: glAccountTypeLabel("REVENUE") },
                { value: "EXPENSE", label: glAccountTypeLabel("EXPENSE") },
              ]}
            />
            <CraftSelect
              id="coa-nb"
              label="Saldo Normal"
              value={normalBalance}
              onChange={setNormalBalance}
              options={[
                { value: "DEBIT", label: "Debit" },
                { value: "CREDIT", label: "Kredit" },
              ]}
            />
          </div>
        ) : null}
        <CraftSelect id="coa-parent" label="Akun Induk" value={parentId} onChange={setParentId} options={parentOpts} />
        {editing && !editing.is_system_account ? (
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Akun Aktif
          </label>
        ) : null}
        <div className="flex justify-end gap-2 pt-1">
          <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
          <ActionButton type="submit" disabled={mut.isPending}>{mut.isPending ? "Menyimpan..." : "Simpan Akun"}</ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}

export function MappingRuleModal({
  auth,
  mapping,
  accounts,
  onClose,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  mapping: AccountMappingRuleDto | null;
  accounts: ChartOfAccountDto[];
  onClose: () => void;
  onFeedback: (fb: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const [drId, setDrId] = useState("");
  const [crId, setCrId] = useState("");

  useEffect(() => {
    if (mapping) {
      setDrId(mapping.debit_account_id);
      setCrId(mapping.credit_account_id);
    }
  }, [mapping]);

  const mut = useMutation({
    mutationFn: () =>
      upsertMappingRule(auth, {
        event_type: mapping!.event_type,
        outlet_id: mapping!.outlet_id,
        debit_account_id: drId,
        credit_account_id: crId,
      }),
    onSuccess: () => {
      onFeedback({ kind: "success", text: `Aturan mapping ${mapping?.event_type} diperbarui.` });
      void qc.invalidateQueries({ queryKey: ["fin-gl", "mappings"] });
      onClose();
    },
    onError: (e) =>
      onFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal memperbarui aturan mapping." }),
  });

  const accOpts = accounts.map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` }));

  return (
    <DetailDrawer
      open={Boolean(mapping)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={mapping ? `Ubah Mapping: ${glEventLabel(mapping.event_type)}` : "Ubah Mapping"}
      subtitle={mapping ? `Kode event: ${mapping.event_type}. Pilih akun debit & kredit untuk jurnal otomatis.` : "Pilih akun debit & kredit yang digunakan saat event bisnis memposting jurnal otomatis."}
    >
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); mut.mutate(); }} className="space-y-3">
        <CraftSelect id="map-dr" label="Akun Debit" value={drId} onChange={setDrId} options={accOpts} />
        <CraftSelect id="map-cr" label="Akun Kredit" value={crId} onChange={setCrId} options={accOpts} />
        <div className="flex justify-end gap-2 pt-1">
          <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
          <ActionButton type="submit" disabled={mut.isPending || !drId || !crId}>{mut.isPending ? "Menyimpan..." : "Simpan Mapping"}</ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
