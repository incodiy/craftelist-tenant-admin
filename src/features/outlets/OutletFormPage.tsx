"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CraftSelect,
  CraftTimeInput,
  EmptyState,
  ErrorState,
  InfoTooltip,
  MapPin,
  RotateCcw,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  createOutlet,
  getOutletDetail,
  getOutletSubscriptionQuota,
  listOutletWarehouses,
  suggestOutletCode,
  updateOutlet,
} from "@/lib/outlets-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { OutletFormSidebar } from "./OutletFormSidebar";
import { OutletOperatingHoursCard } from "./OutletOperatingHoursCard";
import {
  buildCreateOutletPayload,
  buildPartialOutletPatch,
  canManageOutlets,
  createEmptyOutletFormValues,
  outletToFormValues,
  validateOutletForm,
  type OutletFormValues,
} from "./outlets-utils";

const CraftLocation = dynamic(
  () => import("@craftelist/ui/location").then((m) => m.CraftLocation),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-[300px] w-full rounded-xl" />,
  },
);

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function OutletFormPage({
  mode,
  outletId,
}: {
  mode: "create" | "edit";
  outletId?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const isAllowed = !activeRole || canManageOutlets(activeRole);
  const [values, setValues] = useState<OutletFormValues>(() => createEmptyOutletFormValues());
  const [initialized, setInitialized] = useState(mode === "create");
  const [autoCode, setAutoCode] = useState(mode === "create");
  const [codeLoading, setCodeLoading] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [qrCopied, setQrCopied] = useState(false);

  const detailQ = useQuery({
    queryKey: ["tenant", "outlet-detail", activeTenantId, outletId],
    queryFn: () => getOutletDetail(auth, outletId!),
    enabled: Boolean(mode === "edit" && outletId && accessToken && activeTenantId),
  });

  const warehousesQ = useQuery({
    queryKey: ["tenant", "outlet-warehouses", activeTenantId],
    queryFn: () => listOutletWarehouses(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const quotaQ = useQuery({
    queryKey: ["tenant", "subscription-quota", activeTenantId],
    queryFn: () => getOutletSubscriptionQuota(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  useEffect(() => {
    if (mode === "edit" && detailQ.data?.data && !initialized) {
      setValues(outletToFormValues(detailQ.data.data));
      setInitialized(true);
    }
  }, [mode, detailQ.data, initialized]);

  useEffect(() => {
    if (!autoCode || !accessToken || !activeTenantId) return;
    const trimmed = values.name.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      setCodeLoading(true);
      void suggestOutletCode(
        { token: accessToken, tenantId: activeTenantId },
        trimmed,
        mode === "edit" ? outletId : undefined,
      )
        .then((res) => {
          setValues((p) => (p.name.trim() === trimmed ? { ...p, code: res.data.code } : p));
        })
        .catch(() => {
          // Keep current code; backend validates/auto-generates authoritatively on save.
        })
        .finally(() => setCodeLoading(false));
    }, 320);
    return () => window.clearTimeout(timer);
  }, [autoCode, values.name, accessToken, activeTenantId, mode, outletId]);

  const handleRegenerateCode = () => {
    const trimmed = values.name.trim();
    if (!trimmed) {
      setFeedback({ kind: "error", text: "Isi Nama Outlet terlebih dahulu untuk membuat kode otomatis." });
      return;
    }
    setCodeLoading(true);
    setAutoCode(true);
    void suggestOutletCode(auth, trimmed, mode === "edit" ? outletId : undefined)
      .then((res) => {
        setValues((p) => ({ ...p, code: res.data.code }));
      })
      .catch((err) => {
        setFeedback({
          kind: "error",
          text: err instanceof Error ? err.message : "Gagal menghasilkan kode outlet otomatis.",
        });
      })
      .finally(() => setCodeLoading(false));
  };

  const warehouseOptions = useMemo(
    () => [
      { value: "", label: "Otomatis (Gudang Pusat / Default)" },
      ...(warehousesQ.data?.data ?? []).map((w) => ({
        value: w.id,
        label: `${w.name} (${w.code})`,
        description: w.is_central_kitchen ? "Dapur Pusat" : "Gudang Cabang",
      })),
    ],
    [warehousesQ.data],
  );

  const saveMut = useMutation({
    mutationFn: async () => {
      const err = validateOutletForm(values);
      if (err) throw new Error(err);
      if (mode === "create") {
        return createOutlet(auth, buildCreateOutletPayload(values));
      }
      const existing = detailQ.data?.data;
      if (!existing) throw new Error("Data outlet belum dimuat.");
      const patch = buildPartialOutletPatch(existing, values);
      if (Object.keys(patch).length === 0) {
        throw new Error("Tidak ada perubahan untuk disimpan.");
      }
      return updateOutlet(auth, existing.id, patch);
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["tenant", "outlets"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "outlet-detail"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "subscription-quota"] });
      setFeedback({
        kind: "success",
        text: mode === "create" ? `Outlet ${res.data.name} berhasil ditambahkan.` : `Perubahan pada ${res.data.name} disimpan.`,
      });
      router.push("/outlets");
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan data outlet.",
      });
    },
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Silakan masuk terlebih dahulu." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-fg)]">
          Masuk ke Craftelist
        </Link>
      </SurfaceCard>
    );
  }

  if (!isAllowed) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Akses Terbatas" description="Hanya Pemilik Usaha atau Admin Outlet yang dapat menambah atau mengubah cabang." />
        <Link href="/outlets" className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Daftar Outlet
        </Link>
      </SurfaceCard>
    );
  }

  if (mode === "edit" && detailQ.isLoading) {
    return <SkeletonBlock className="h-[520px] w-full rounded-2xl" />;
  }

  if (mode === "edit" && detailQ.isError) {
    return <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />;
  }

  const latNum = values.latitude.trim() ? Number(values.latitude) : undefined;
  const lngNum = values.longitude.trim() ? Number(values.longitude) : undefined;
  const hasValidCoords = latNum !== undefined && lngNum !== undefined && Number.isFinite(latNum) && Number.isFinite(lngNum);
  const inputCls = "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";

  return (
    <form
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFeedback(null);
        saveMut.mutate();
      }}
      className="space-y-5"
    >
      <header className="space-y-1">
        <Link href="/outlets" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Outlet &amp; Lokasi GPS
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">
          {mode === "create" ? "Tambah Outlet Baru" : `Edit Outlet — ${detailQ.data?.data.name ?? ""}`}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Atur identitas cabang, titik koordinat GPS interaktif, jam operasional, gudang produksi, dan aturan pre-order.
        </p>
      </header>

      {feedback ? (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "error"
              ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
              : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {warehousesQ.isError ? (
        <ErrorState message={`Gagal memuat daftar gudang: ${warehousesQ.error.message}`} onRetry={() => void warehousesQ.refetch()} />
      ) : null}
      {quotaQ.isError ? (
        <ErrorState message={`Gagal memuat kuota langganan: ${quotaQ.error.message}`} onRetry={() => void quotaQ.refetch()} />
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[var(--text)]">Identitas &amp; Alamat Cabang</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Nama Outlet *</span>
                <input required maxLength={160} placeholder="mis. Outlet Cabang Buah Batu" value={values.name} onChange={(e) => setValues((p) => ({ ...p, name: e.target.value }))} className={inputCls} />
              </label>
              <div className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <div className="flex items-center justify-between gap-2">
                  <span>Kode Outlet *</span>
                  <button
                    type="button"
                    disabled={codeLoading}
                    onClick={handleRegenerateCode}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] transition hover:underline disabled:opacity-50"
                  >
                    <RotateCcw className={`h-3 w-3 ${codeLoading ? "animate-spin" : ""}`} aria-hidden="true" />
                    {codeLoading ? "Mengecek DB..." : autoCode ? "Otomatis (Unik)" : "Buat dari Nama"}
                  </button>
                </div>
                <input
                  required
                  maxLength={40}
                  placeholder="Otomatis dari nama outlet..."
                  value={values.code}
                  onChange={(e) => {
                    setAutoCode(false);
                    setValues((p) => ({ ...p, code: e.target.value }));
                  }}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)] sm:col-span-2">
                <span>Alamat Lengkap</span>
                <input placeholder="Jalan, nomor, patokan..." value={values.address} onChange={(e) => setValues((p) => ({ ...p, address: e.target.value }))} className={inputCls} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Kota / Kabupaten</span>
                <input placeholder="mis. Bandung" value={values.city} onChange={(e) => setValues((p) => ({ ...p, city: e.target.value }))} className={inputCls} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Kecamatan</span>
                <input placeholder="mis. Coblong" value={values.district} onChange={(e) => setValues((p) => ({ ...p, district: e.target.value }))} className={inputCls} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)] sm:col-span-2">
                <span>Nomor WhatsApp Cabang (opsional)</span>
                <input type="tel" maxLength={24} placeholder="mis. 6281220001122 (dipakai tombol hubungi cabang di Storefront)" value={values.whatsapp_number} onChange={(e) => setValues((p) => ({ ...p, whatsapp_number: e.target.value }))} className={`${inputCls} font-mono tabular-nums`} />
              </label>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[var(--text)]">Titik Koordinat GPS</h2>
                <InfoTooltip title="Pilih Titik Peta" content="Cari lokasi atau geser pin di peta untuk mengisi koordinat GPS secara otomatis. Digunakan untuk direktori publik & hitung jarak." />
              </div>
              {hasValidCoords ? (
                <button type="button" onClick={() => setValues((p) => ({ ...p, latitude: "", longitude: "" }))} className="text-[11px] font-semibold text-[var(--danger-fg)] hover:underline">
                  Hapus Koordinat
                </button>
              ) : null}
            </div>
            <div className="overflow-hidden rounded-xl border border-[var(--border)]">
              <CraftLocation
                tier="enterprise"
                locale="id"
                mapHeight={300}
                zoom={hasValidCoords ? 15 : 12}
                showAutoInputs={false}
                initialAddress={values.address}
                initialCity={values.city}
                initialCoords={hasValidCoords ? { lat: latNum, lng: lngNum } : undefined}
                searchPlaceholder="Cari alamat, gedung, atau nama jalan outlet..."
                enableFullscreen
                enableDarkTiles
                enableIndonesianAddressParser
                enableMultiProvider
                enableGeofencing={false}
                enableTravelRouting={false}
                enableNearbyRadar={false}
                enableMapExport={false}
                enableMultiLocation={false}
                enableGeoSpatialImportExport={false}
                enableRoutePlanner={false}
                enableLiveTracking={false}
                enableRideDispatch={false}
                enableSavedPlaces={false}
                enableHeatmap={false}
                enableLiveTraffic={false}
                enableWeatherAqi={false}
                onLocationSelected={(loc) => {
                  setValues((p) => ({
                    ...p,
                    latitude: loc.lat !== undefined ? loc.lat.toFixed(7) : p.latitude,
                    longitude: loc.lng !== undefined ? loc.lng.toFixed(7) : p.longitude,
                    address: p.address.trim() ? p.address : (loc.address ?? ""),
                    city: p.city.trim() ? p.city : (loc.city || loc.hierarchy?.city || ""),
                    district: p.district.trim() ? p.district : (loc.district || loc.hierarchy?.district || ""),
                  }));
                }}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Latitude (-90 s.d. 90)</span>
                <input inputMode="decimal" placeholder="-6.9059770" value={values.latitude} onChange={(e) => setValues((p) => ({ ...p, latitude: e.target.value }))} className={`${inputCls} font-mono tabular-nums`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Longitude (-180 s.d. 180)</span>
                <input inputMode="decimal" placeholder="107.6131440" value={values.longitude} onChange={(e) => setValues((p) => ({ ...p, longitude: e.target.value }))} className={`${inputCls} font-mono tabular-nums`} />
              </label>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[var(--text)]">Operasional, Gudang &amp; Aturan Pre-Order</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 text-xs font-semibold text-[var(--text)] sm:col-span-2">
                <span>Gudang Sumber Produksi</span>
                <CraftSelect
                  value={values.production_source_warehouse_id}
                  onChange={(val) => setValues((p) => ({ ...p, production_source_warehouse_id: val }))}
                  options={warehouseOptions}
                  placeholder="Pilih gudang acuan cek bahan PO..."
                />
              </div>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Kuota PO Harian Default (0 = Tutup)</span>
                <input type="number" min={0} disabled={values.po_quota_unlimited} value={values.daily_po_quota} onChange={(e) => setValues((p) => ({ ...p, daily_po_quota: e.target.value }))} className={`${inputCls} font-mono tabular-nums disabled:opacity-50`} />
              </label>
              <label className="flex cursor-pointer items-center gap-2 self-end rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 px-3 py-2.5 text-xs font-semibold text-[var(--text)]">
                <input type="checkbox" checked={values.po_quota_unlimited} onChange={(e) => setValues((p) => ({ ...p, po_quota_unlimited: e.target.checked }))} className="h-4 w-4 accent-[var(--primary)]" />
                <span>Kuota PO Tanpa Batas (∞)</span>
              </label>
              <div className="space-y-1.5 text-xs font-semibold text-[var(--text)] sm:col-span-2">
                <span>Tutup Rutin Mingguan PO</span>
                <div className="flex flex-wrap gap-1.5">
                  {[{ id: 1, s: "Sen" }, { id: 2, s: "Sel" }, { id: 3, s: "Rab" }, { id: 4, s: "Kam" }, { id: 5, s: "Jum" }, { id: 6, s: "Sab" }, { id: 7, s: "Min" }].map((w) => {
                    const active = values.closed_weekdays.includes(w.id);
                    return (
                      <button key={w.id} type="button" onClick={() => setValues((p) => ({ ...p, closed_weekdays: active ? p.closed_weekdays.filter((d) => d !== w.id) : [...p.closed_weekdays, w.id] }))} className={`min-h-8 rounded-lg border px-2.5 font-semibold transition ${active ? "border-[var(--danger)]/50 bg-[var(--danger-bg)] text-[var(--danger-fg)]" : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]"}`}>
                        {w.s}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs sm:col-span-2">
                <input type="checkbox" checked={values.auto_close_national_holidays} onChange={(e) => setValues((p) => ({ ...p, auto_close_national_holidays: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                <span>
                  <span className="block font-semibold text-[var(--text)]">Tutup PO Otomatis Saat Libur Nasional</span>
                  <span className="text-[var(--text-muted)]">Mengacu dinamis ke tabel kalender libur nasional sesuai tahun berjalan (nonaktifkan jika outlet tetap buka saat hari besar).</span>
                </span>
              </label>
              <div className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Jam Cut-Off PO (opsional)</span>
                <CraftTimeInput
                  ariaLabel="Jam Cut-Off PO"
                  placeholder="Pilih jam cut-off (opsional)"
                  value={values.po_cutoff_time}
                  onChange={(po_cutoff_time) => setValues((p) => ({ ...p, po_cutoff_time }))}
                />
              </div>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>TTL Reservasi PO (15–1440 mnt)</span>
                <input type="number" min={15} max={1440} value={values.po_reservation_ttl_minutes} onChange={(e) => setValues((p) => ({ ...p, po_reservation_ttl_minutes: e.target.value }))} className={`${inputCls} font-mono tabular-nums`} />
              </label>
            </div>
            <div className="space-y-2.5 pt-1">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs">
                <input type="checkbox" checked={values.auto_complete_walk_in_ready} onChange={(e) => setValues((p) => ({ ...p, auto_complete_walk_in_ready: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                <span>
                  <span className="block font-semibold text-[var(--text)]">Auto-Selesai Walk-In Siap Saji (POS)</span>
                  <span className="text-[var(--text-muted)]">Pesanan Walk-In lunas dengan waktu persiapan 0 menit langsung berstatus Selesai (masuk omzet Cockpit) tanpa menekan tombol Serahkan. Nonaktifkan jika setiap pesanan wajib diserahkan lewat Antrian TV.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs">
                <input type="checkbox" checked={values.strict_po_material_check} onChange={(e) => setValues((p) => ({ ...p, strict_po_material_check: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                <span>
                  <span className="block font-semibold text-[var(--text)]">Validasi Ketat Bahan Baku PO</span>
                  <span className="text-[var(--text-muted)]">Cegah penerimaan pre-order jika stok bahan gudang sumber tidak mencukupi.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 text-xs">
                <input type="checkbox" checked={values.directory_opt_in} onChange={(e) => setValues((p) => ({ ...p, directory_opt_in: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                <span>
                  <span className="block font-semibold text-[var(--text)]">Tampilkan di Direktori Publik (Ruang B)</span>
                  <span className="text-[var(--text-muted)]">Nonaktif secara default agar storefront tetap steril (Ruang A). Aktifkan hanya jika ingin cabang tampil pada pencarian aplikasi pelanggan.</span>
                </span>
              </label>
            </div>
          </section>

          <OutletOperatingHoursCard
            value={values.hours}
            disabled={saveMut.isPending}
            onChange={(hours) => setValues((p) => ({ ...p, hours }))}
          />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <OutletFormSidebar
            mode={mode}
            values={values}
            existing={detailQ.data?.data ?? null}
            quota={quotaQ.data?.data ?? null}
            submitting={saveMut.isPending}
            canSubmit={isAllowed}
            onCancel={() => router.push("/outlets")}
            qrCopied={qrCopied}
            onCopyQr={() => {
              const tok = detailQ.data?.data.qr_token;
              if (!tok || typeof navigator === "undefined") return;
              void navigator.clipboard.writeText(tok).then(() => {
                setQrCopied(true);
                window.setTimeout(() => setQrCopied(false), 1800);
              });
            }}
          />
        </aside>
      </div>
    </form>
  );
}
