"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftSelect,
  DetailDrawer,
} from "@craftelist/ui/primitives";
import type { DepartmentDto, JobPositionDto } from "@/lib/hr-api";
import type { LeaveTypeDto } from "@/lib/hr-full-api";

const INPUT_CLS =
  "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]";

export function DepartmentEditModal({
  item,
  saving,
  onClose,
  onSave,
}: {
  item: DepartmentDto | null;
  saving: boolean;
  onClose: () => void;
  onSave: (id: string, body: { name: string; is_active: boolean }) => void;
}) {
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (item) {
      setName(item.name);
      setIsActive(item.is_active);
    }
  }, [item]);

  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title={item ? `Edit Departemen — ${item.code}` : "Edit Departemen"}
      subtitle="Kode departemen bersifat tetap; ubah nama atau status aktif."
    >
      {item ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            onSave(item.id, { name: name.trim(), is_active: isActive });
          }}
          className="space-y-3 text-xs"
        >
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text)]">Nama Departemen *</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            Aktif digunakan
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
            <ActionButton type="submit" disabled={saving || !name.trim()}>
              {saving ? "Menyimpan..." : "Simpan"}
            </ActionButton>
          </div>
        </form>
      ) : null}
    </DetailDrawer>
  );
}

export function PositionEditModal({
  item,
  departments,
  saving,
  onClose,
  onSave,
}: {
  item: JobPositionDto | null;
  departments: DepartmentDto[];
  saving: boolean;
  onClose: () => void;
  onSave: (id: string, body: { department_id: string; name: string; is_active: boolean }) => void;
}) {
  const [deptId, setDeptId] = useState("");
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (item) {
      setDeptId(item.department_id);
      setName(item.name);
      setIsActive(item.is_active);
    }
  }, [item]);

  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title={item ? `Edit Jabatan — ${item.code}` : "Edit Jabatan"}
      subtitle="Perbarui departemen induk, nama jabatan, atau status aktif."
    >
      {item ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            onSave(item.id, { department_id: deptId, name: name.trim(), is_active: isActive });
          }}
          className="space-y-3 text-xs"
        >
          <CraftSelect
            id="edit-pos-dept"
            label="Departemen"
            value={deptId}
            onChange={setDeptId}
            options={departments.map((d) => ({ value: d.id, label: d.name }))}
          />
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text)]">Nama Jabatan *</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            Aktif digunakan
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
            <ActionButton type="submit" disabled={saving || !deptId || !name.trim()}>
              {saving ? "Menyimpan..." : "Simpan"}
            </ActionButton>
          </div>
        </form>
      ) : null}
    </DetailDrawer>
  );
}

export function LeaveTypeEditModal({
  item,
  saving,
  onClose,
  onSave,
}: {
  item: LeaveTypeDto | null;
  saving: boolean;
  onClose: () => void;
  onSave: (id: string, body: { name: string; is_paid: boolean; annual_quota_days: number; is_active: boolean }) => void;
}) {
  const [name, setName] = useState("");
  const [quota, setQuota] = useState("0");
  const [isPaid, setIsPaid] = useState(true);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (item) {
      setName(item.name);
      setQuota(String(item.annual_quota_days));
      setIsPaid(item.is_paid);
      setIsActive(item.is_active);
    }
  }, [item]);

  return (
    <DetailDrawer
      open={Boolean(item)}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-md"
      title={item ? `Edit Jenis Cuti — ${item.code}` : "Edit Jenis Cuti"}
      subtitle="Atur kuota tahunan, status berbayar, dan keaktifan jenis cuti."
    >
      {item ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            onSave(item.id, {
              name: name.trim(),
              is_paid: isPaid,
              annual_quota_days: Math.max(0, Number(quota) || 0),
              is_active: isActive,
            });
          }}
          className="space-y-3 text-xs"
        >
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text)]">Nama Jenis Cuti *</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text)]">Kuota Tahunan (hari)</span>
            <input
              type="number"
              min="0"
              value={quota}
              onChange={(e) => setQuota(e.target.value)}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3">
              <input
                type="checkbox"
                checked={isPaid}
                onChange={(e) => setIsPaid(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Berbayar (Paid)
            </label>
            <label className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Aktif
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" onClick={onClose}>Batal</ActionButton>
            <ActionButton type="submit" disabled={saving || !name.trim()}>
              {saving ? "Menyimpan..." : "Simpan"}
            </ActionButton>
          </div>
        </form>
      ) : null}
    </DetailDrawer>
  );
}
