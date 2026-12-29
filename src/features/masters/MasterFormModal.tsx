"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftSelect,
  DetailDrawer,
  ErrorState,
} from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import {
  createMasterRecord,
  listMasterRecords,
  updateMasterRecord,
  type MasterRecord,
  type MasterSlug,
} from "@/lib/masters-api";
import { listOutlets } from "@/lib/outlets-api";
import { MasterCourierFields } from "./MasterCourierFields";
import { MasterSubGroupFields } from "./MasterSubGroupFields";
import {
  CATEGORY_SCOPE_OPTIONS,
  diffMasterPatch,
  EXPENSE_ALLOCATION_OPTIONS,
  getMasterTabMeta,
  TEMPERATURE_ZONE_OPTIONS,
  UNIT_DIMENSION_OPTIONS,
  validateLightMaster,
} from "./masters-config";

function buildInitialState(slug: MasterSlug, row?: MasterRecord | null): Record<string, unknown> {
  if (row) return { ...row };
  switch (slug) {
    case "warehouses":
      return { code: "", name: "", outlet_id: "", is_central_kitchen: false };
    case "storage-locations":
      return { warehouse_id: "", code: "", name: "", temperature_zone: "" };
    case "categories":
      return { name: "", category_scope: "PRODUCT", parent_id: "", sort_order: "0" };
    case "units":
      return { code: "", name: "", dimension: "MASS", is_base_unit: false };
    case "unit-conversions":
      return { from_unit_id: "", to_unit_id: "", factor: "" };
    case "waste-reasons":
      return { code: "", name: "", affects_pnl_expense: true, is_active: true };
    case "expense-categories":
      return { code: "", name: "", default_allocation: "BISNIS", is_cogs_excluded_operational: true };
    case "delivery-zones":
      return { outlet_id: "", name: "", max_distance_km: "", flat_fee: "0", is_active: true };
    case "couriers":
      return {
        outlet_id: "", code: "", name: "", courier_kind: "INTERNAL",
        default_fee: "0", estimated_minutes: "30",
        contact_name: "", contact_phone: "", vehicle_info: "", is_active: true,
      };
    case "substitution-groups":
      return { code: "", name: "", description: "", is_active: true };
    default:
      return {};
  }
}

function normalizePayload(slug: MasterSlug, form: Record<string, unknown>): Record<string, unknown> {
  const s = (k: string) => String(form[k] ?? "").trim();
  switch (slug) {
    case "warehouses":
      return {
        code: s("code"),
        name: s("name"),
        outlet_id: s("outlet_id") || null,
        is_central_kitchen: Boolean(form.is_central_kitchen),
      };
    case "storage-locations":
      return {
        warehouse_id: s("warehouse_id"),
        code: s("code"),
        name: s("name"),
        temperature_zone: s("temperature_zone") || "",
      };
    case "categories":
      return {
        name: s("name"),
        category_scope: s("category_scope"),
        parent_id: s("parent_id") || null,
        sort_order: Number(form.sort_order || 0),
      };
    case "units":
      return {
        code: s("code"),
        name: s("name"),
        dimension: s("dimension"),
        is_base_unit: Boolean(form.is_base_unit),
      };
    case "unit-conversions":
      return {
        from_unit_id: s("from_unit_id"),
        to_unit_id: s("to_unit_id"),
        factor: s("factor"),
      };
    case "waste-reasons":
      return {
        code: s("code"),
        name: s("name"),
        affects_pnl_expense: Boolean(form.affects_pnl_expense),
        is_active: Boolean(form.is_active),
      };
    case "expense-categories":
      return {
        code: s("code"),
        name: s("name"),
        default_allocation: s("default_allocation"),
        is_cogs_excluded_operational: Boolean(form.is_cogs_excluded_operational),
      };
    case "delivery-zones":
      return {
        outlet_id: s("outlet_id"),
        name: s("name"),
        max_distance_km: s("max_distance_km") || null,
        flat_fee: s("flat_fee") || "0",
        is_active: Boolean(form.is_active),
      };
    case "couriers":
      return {
        outlet_id: s("outlet_id") || null,
        code: s("code").toUpperCase(),
        name: s("name"),
        courier_kind: s("courier_kind") || "INTERNAL",
        default_fee: s("default_fee") || "0",
        estimated_minutes: Math.max(0, Math.floor(Number(form.estimated_minutes) || 0)),
        contact_name: s("contact_name") || null,
        contact_phone: s("contact_phone") || null,
        vehicle_info: s("vehicle_info") || null,
        is_active: Boolean(form.is_active),
      };
    case "substitution-groups":
      return {
        code: s("code").toUpperCase(),
        name: s("name"),
        description: s("description") || null,
        is_active: form.is_active !== false,
      };
    default:
      return form;
  }
}

export function MasterFormModal({
  open,
  slug,
  editing,
  auth,
  onClose,
  onSaved,
}: {
  open: boolean;
  slug: MasterSlug;
  editing: MasterRecord | null;
  auth: TenantAuthOptions;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const meta = getMasterTabMeta(slug);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(buildInitialState(slug, editing));
      setErrorMsg(null);
    }
  }, [open, slug, editing]);

  const needOutlets = slug === "warehouses" || slug === "delivery-zones" || slug === "couriers";
  const needWarehouses = slug === "storage-locations";
  const needUnits = slug === "unit-conversions";
  const needCats = slug === "categories";

  const outletsQ = useQuery({
    queryKey: ["tenant", "outlets", auth.tenantId],
    queryFn: () => listOutlets(auth, { page: 1, per_page: 100 }),
    enabled: open && needOutlets && Boolean(auth.token && auth.tenantId),
  });
  const whQ = useQuery({
    queryKey: ["tenant", "masters", auth.tenantId, "warehouses"],
    queryFn: () => listMasterRecords(auth, "warehouses"),
    enabled: open && needWarehouses && Boolean(auth.token && auth.tenantId),
  });
  const unitsQ = useQuery({
    queryKey: ["tenant", "masters", auth.tenantId, "units"],
    queryFn: () => listMasterRecords(auth, "units"),
    enabled: open && needUnits && Boolean(auth.token && auth.tenantId),
  });
  const catsQ = useQuery({
    queryKey: ["tenant", "masters", auth.tenantId, "categories"],
    queryFn: () => listMasterRecords(auth, "categories"),
    enabled: open && needCats && Boolean(auth.token && auth.tenantId),
  });

  const outletOpts = useMemo(
    () => [
      ...(slug === "warehouses" || slug === "couriers"
        ? [{ value: "", label: slug === "couriers" ? "Semua Outlet (Lintas Cabang)" : "Gudang Umum (Lintas Outlet)" }]
        : []),
      ...(outletsQ.data?.data ?? []).map((o) => ({ value: o.id, label: `${o.name} (${o.code})` })),
    ],
    [outletsQ.data, slug],
  );
  const whOpts = useMemo(
    () => (whQ.data?.data ?? []).map((w) => ({ value: w.id, label: `${String(w.name)} (${String(w.code)})` })),
    [whQ.data],
  );
  const unitOpts = useMemo(
    () => (unitsQ.data?.data ?? []).map((u) => ({ value: u.id, label: `${String(u.name)} (${String(u.code)})` })),
    [unitsQ.data],
  );
  const catOpts = useMemo(
    () => [
      { value: "", label: "Tanpa Kategori Induk" },
      ...(catsQ.data?.data ?? [])
        .filter((c) => !editing || c.id !== editing.id)
        .map((c) => ({ value: c.id, label: String(c.name) })),
    ],
    [catsQ.data, editing],
  );

  const saveMut = useMutation({
    mutationFn: async () => {
      const normalized = normalizePayload(slug, form);
      const err = validateLightMaster(slug, normalized);
      if (err) throw new Error(err);
      if (!editing) {
        return createMasterRecord(auth, slug, normalized);
      }
      const prevNorm = normalizePayload(slug, buildInitialState(slug, editing));
      const patch = diffMasterPatch(prevNorm, normalized);
      if (slug === "warehouses" && patch.outlet_id === null) {
        patch.clear_outlet = true;
        delete patch.outlet_id;
      }
      if (slug === "categories" && patch.parent_id === null) {
        patch.clear_parent = true;
        delete patch.parent_id;
      }
      if (slug === "delivery-zones" && patch.max_distance_km === null) {
        patch.clear_max_distance = true;
        delete patch.max_distance_km;
      }
      if (slug === "couriers" && patch.outlet_id === null) {
        patch.clear_outlet = true;
        delete patch.outlet_id;
      }
      if (slug === "substitution-groups" && patch.description === null) {
        patch.clear_description = true;
        delete patch.description;
      }
      if (Object.keys(patch).length === 0) {
        throw new Error("Tidak ada perubahan untuk disimpan.");
      }
      return updateMasterRecord(auth, slug, editing.id, patch);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "masters"] });
      onSaved(editing ? `${meta.singular} berhasil diperbarui.` : `${meta.singular} berhasil ditambahkan.`);
      onClose();
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : `Gagal menyimpan ${meta.singular.toLowerCase()}.`);
    },
  });

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";
  const setField = (k: string, v: unknown) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={editing ? `Edit ${meta.singular}` : `Tambah ${meta.singular} Baru`}
      subtitle={meta.description}
    >
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          setErrorMsg(null);
          saveMut.mutate();
        }}
        className="space-y-4"
      >
        {errorMsg ? (
          <div role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-fg)]">
            {errorMsg}
          </div>
        ) : null}

        {needOutlets && outletsQ.isError ? (
          <ErrorState message={`Gagal memuat outlet: ${outletsQ.error.message}`} onRetry={() => void outletsQ.refetch()} />
        ) : null}
        {needWarehouses && whQ.isError ? (
          <ErrorState message={`Gagal memuat gudang: ${whQ.error.message}`} onRetry={() => void whQ.refetch()} />
        ) : null}
        {needUnits && unitsQ.isError ? (
          <ErrorState message={`Gagal memuat satuan: ${unitsQ.error.message}`} onRetry={() => void unitsQ.refetch()} />
        ) : null}
        {needCats && catsQ.isError ? (
          <ErrorState message={`Gagal memuat kategori: ${catsQ.error.message}`} onRetry={() => void catsQ.refetch()} />
        ) : null}

        {slug === "warehouses" ? (
          <>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Kode Gudang *</span>
              <input required maxLength={40} value={String(form.code ?? "")} onChange={(e) => setField("code", e.target.value)} className={`${inputCls} font-mono`} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Nama Gudang *</span>
              <input required maxLength={120} value={String(form.name ?? "")} onChange={(e) => setField("name", e.target.value)} className={inputCls} />
            </label>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Terikat ke Outlet</span>
              <CraftSelect value={String(form.outlet_id ?? "")} onChange={(v) => setField("outlet_id", v)} options={outletOpts} placeholder="Pilih outlet..." />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
              <input type="checkbox" checked={Boolean(form.is_central_kitchen)} onChange={(e) => setField("is_central_kitchen", e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              <span>Jadikan sebagai Dapur Pusat (Central Kitchen)</span>
            </label>
          </>
        ) : null}

        {slug === "storage-locations" ? (
          <>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Gudang *</span>
              <CraftSelect value={String(form.warehouse_id ?? "")} onChange={(v) => setField("warehouse_id", v)} options={whOpts} placeholder="Pilih gudang..." />
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Kode Rak / Lokasi *</span>
              <input required maxLength={40} value={String(form.code ?? "")} onChange={(e) => setField("code", e.target.value)} className={`${inputCls} font-mono`} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Nama Lokasi *</span>
              <input required maxLength={120} value={String(form.name ?? "")} onChange={(e) => setField("name", e.target.value)} className={inputCls} />
            </label>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Zona Suhu</span>
              <CraftSelect value={String(form.temperature_zone ?? "")} onChange={(v) => setField("temperature_zone", v)} options={TEMPERATURE_ZONE_OPTIONS} placeholder="Pilih zona suhu..." />
            </div>
          </>
        ) : null}

        {slug === "categories" ? (
          <>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Nama Kategori *</span>
              <input required maxLength={120} value={String(form.name ?? "")} onChange={(e) => setField("name", e.target.value)} className={inputCls} />
            </label>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Cakupan *</span>
              <CraftSelect value={String(form.category_scope ?? "PRODUCT")} onChange={(v) => setField("category_scope", v)} options={CATEGORY_SCOPE_OPTIONS} />
            </div>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Kategori Induk (opsional)</span>
              <CraftSelect value={String(form.parent_id ?? "")} onChange={(v) => setField("parent_id", v)} options={catOpts} placeholder="Tanpa induk..." />
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Urutan Tampil</span>
              <input type="number" value={String(form.sort_order ?? 0)} onChange={(e) => setField("sort_order", e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
            </label>
          </>
        ) : null}

        {slug === "units" ? (
          <>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Kode / Simbol Satuan *</span>
              <input required maxLength={24} value={String(form.code ?? "")} onChange={(e) => setField("code", e.target.value)} className={`${inputCls} font-mono`} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Nama Satuan *</span>
              <input required maxLength={80} value={String(form.name ?? "")} onChange={(e) => setField("name", e.target.value)} className={inputCls} />
            </label>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Dimensi Ukur *</span>
              <CraftSelect value={String(form.dimension ?? "MASS")} onChange={(v) => setField("dimension", v)} options={UNIT_DIMENSION_OPTIONS} />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
              <input type="checkbox" checked={Boolean(form.is_base_unit)} onChange={(e) => setField("is_base_unit", e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              <span>Jadikan sebagai Satuan Dasar (resep &amp; HPP)</span>
            </label>
          </>
        ) : null}

        {slug === "unit-conversions" ? (
          <>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Dari Satuan (1 unit) *</span>
              <CraftSelect value={String(form.from_unit_id ?? "")} onChange={(v) => setField("from_unit_id", v)} options={unitOpts} placeholder="Pilih satuan asal..." />
            </div>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Ke Satuan Tujuan *</span>
              <CraftSelect value={String(form.to_unit_id ?? "")} onChange={(v) => setField("to_unit_id", v)} options={unitOpts} placeholder="Pilih satuan tujuan..." />
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Faktor Pengali (&gt; 0, mis. 1000) *</span>
              <input required inputMode="decimal" value={String(form.factor ?? "")} onChange={(e) => setField("factor", e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
            </label>
          </>
        ) : null}

        {slug === "waste-reasons" ? (
          <>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Kode Alasan *</span>
              <input required maxLength={40} value={String(form.code ?? "")} onChange={(e) => setField("code", e.target.value)} className={`${inputCls} font-mono`} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Nama Alasan Waste *</span>
              <input required maxLength={120} value={String(form.name ?? "")} onChange={(e) => setField("name", e.target.value)} className={inputCls} />
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
              <input type="checkbox" checked={Boolean(form.affects_pnl_expense)} onChange={(e) => setField("affects_pnl_expense", e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              <span>Catat sebagai beban waste pada laporan Laba Rugi (P&amp;L)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
              <input type="checkbox" checked={Boolean(form.is_active)} onChange={(e) => setField("is_active", e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              <span>Aktif</span>
            </label>
          </>
        ) : null}

        {slug === "expense-categories" ? (
          <>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Kode Kategori *</span>
              <input required maxLength={40} value={String(form.code ?? "")} onChange={(e) => setField("code", e.target.value)} className={`${inputCls} font-mono`} />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Nama Kategori Biaya *</span>
              <input required maxLength={120} value={String(form.name ?? "")} onChange={(e) => setField("name", e.target.value)} className={inputCls} />
            </label>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Alokasi Default (SP-07) *</span>
              <CraftSelect value={String(form.default_allocation ?? "BISNIS")} onChange={(v) => setField("default_allocation", v)} options={EXPENSE_ALLOCATION_OPTIONS} />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
              <input type="checkbox" checked={Boolean(form.is_cogs_excluded_operational)} onChange={(e) => setField("is_cogs_excluded_operational", e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              <span>Beban operasional (di luar HPP bahan baku langsung)</span>
            </label>
          </>
        ) : null}

        {slug === "delivery-zones" ? (
          <>
            <div className="space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Outlet Pengirim *</span>
              <CraftSelect value={String(form.outlet_id ?? "")} onChange={(v) => setField("outlet_id", v)} options={outletOpts} placeholder="Pilih outlet..." />
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
              <span>Nama Zona Kirim *</span>
              <input required maxLength={120} value={String(form.name ?? "")} onChange={(e) => setField("name", e.target.value)} className={inputCls} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
                <span>Radius Maks (km)</span>
                <input inputMode="decimal" placeholder="mis. 5" value={String(form.max_distance_km ?? "")} onChange={(e) => setField("max_distance_km", e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
                <span>Ongkir Flat (Rp) *</span>
                <input required inputMode="decimal" value={String(form.flat_fee ?? "0")} onChange={(e) => setField("flat_fee", e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
              </label>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
              <input type="checkbox" checked={Boolean(form.is_active)} onChange={(e) => setField("is_active", e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
              <span>Aktif di Storefront</span>
            </label>
          </>
        ) : null}

        {slug === "couriers" ? (
          <MasterCourierFields form={form} outletOpts={outletOpts} inputCls={inputCls} setField={setField} />
        ) : null}
        {slug === "substitution-groups" ? (
          <MasterSubGroupFields form={form} inputCls={inputCls} setField={setField} />
        ) : null}

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] pt-3">
          <button type="button" onClick={onClose} className="inline-flex h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">Batal</button>
          <ActionButton type="submit" disabled={saveMut.isPending} className="h-10">{saveMut.isPending ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan Data"}</ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
