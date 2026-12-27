"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import {
  ActionButton,
  ArrowLeft,
  CraftSelect,
  CreditCard,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  createMasterRecord,
  getPaymentMethodDetail,
  updateMasterRecord,
} from "@/lib/masters-api";
import { uploadPublicImage } from "@/lib/media-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import {
  canManageMasters,
  diffMasterPatch,
  labelEnumValue,
  PAYMENT_CHANNEL_OPTIONS,
} from "./masters-config";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function PaymentMethodFormPage({
  mode,
  paymentMethodId,
}: {
  mode: "create" | "edit";
  paymentMethodId?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const auth = { token: accessToken, tenantId: activeTenantId };
  const isAllowed = !activeRole || canManageMasters(activeRole);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [channelType, setChannelType] = useState("CASH");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [qrisAssetId, setQrisAssetId] = useState<string | null>(null);
  const [qrisUrl, setQrisUrl] = useState<string | null>(null);
  const [isOfflineAllowed, setIsOfflineAllowed] = useState(false);
  const [requiresManual, setRequiresManual] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [initialized, setInitialized] = useState(mode === "create");
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const detailQ = useQuery({
    queryKey: ["tenant", "payment-method-detail", activeTenantId, paymentMethodId],
    queryFn: () => getPaymentMethodDetail(auth, paymentMethodId!),
    enabled: Boolean(mode === "edit" && paymentMethodId && accessToken && activeTenantId),
  });

  useEffect(() => {
    if (mode === "edit" && detailQ.data?.data && !initialized) {
      const d = detailQ.data.data;
      setCode(d.code);
      setName(d.name);
      setChannelType(d.channel_type);
      setAccountNumber(d.account_number ?? "");
      setAccountHolder(d.account_holder ?? "");
      setQrisAssetId(d.static_qris_asset_id ?? null);
      setQrisUrl(d.static_qris_public_url ?? null);
      setIsOfflineAllowed(d.is_offline_allowed);
      setRequiresManual(d.requires_manual_verification);
      setIsActive(d.is_active);
      setInitialized(true);
    }
  }, [mode, detailQ.data, initialized]);

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!code.trim()) throw new Error("Kode metode bayar wajib diisi.");
      if (!name.trim()) throw new Error("Nama metode bayar wajib diisi.");
      const nextPayload: Record<string, unknown> = {
        code: code.trim(),
        name: name.trim(),
        channel_type: channelType,
        is_offline_allowed: isOfflineAllowed,
        requires_manual_verification: requiresManual,
        account_number: accountNumber.trim(),
        account_holder: accountHolder.trim(),
        static_qris_asset_id: qrisAssetId,
        is_active: isActive,
      };
      if (mode === "create") {
        return createMasterRecord(auth, "payment-methods", {
          ...nextPayload,
          account_number: accountNumber.trim() || null,
          account_holder: accountHolder.trim() || null,
        });
      }
      const d = detailQ.data?.data;
      if (!d) throw new Error("Data metode bayar belum dimuat.");
      const prev: Record<string, unknown> = {
        code: d.code,
        name: d.name,
        channel_type: d.channel_type,
        is_offline_allowed: d.is_offline_allowed,
        requires_manual_verification: d.requires_manual_verification,
        account_number: d.account_number ?? "",
        account_holder: d.account_holder ?? "",
        static_qris_asset_id: d.static_qris_asset_id ?? null,
        is_active: d.is_active,
      };
      const patch = diffMasterPatch(prev, nextPayload);
      if ("static_qris_asset_id" in patch && patch.static_qris_asset_id === null) {
        patch.clear_static_qris = true;
        delete patch.static_qris_asset_id;
      }
      if (Object.keys(patch).length === 0) {
        throw new Error("Tidak ada perubahan untuk disimpan.");
      }
      return updateMasterRecord(auth, "payment-methods", d.id, patch);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "masters"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "payment-method-detail"] });
      router.push("/masters?tab=payment-methods");
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan metode pembayaran.",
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
        <EmptyState title="Akses Terbatas" description="Hanya Pemilik Usaha atau Admin Outlet yang dapat mengelola metode bayar." />
        <Link href="/masters?tab=payment-methods" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)]">
          Kembali ke Master Data
        </Link>
      </SurfaceCard>
    );
  }

  if (mode === "edit" && detailQ.isLoading) return <SkeletonBlock className="h-[420px] w-full rounded-2xl" />;
  if (mode === "edit" && detailQ.isError) return <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />;

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";
  const showBankFields = channelType === "MANUAL_TRANSFER" || channelType === "STATIC_QRIS";
  const showQrisUpload = channelType === "STATIC_QRIS";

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
        <Link href="/masters?tab=payment-methods" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Metode Bayar
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">
          {mode === "create" ? "Tambah Metode Bayar" : `Edit Metode Bayar — ${detailQ.data?.data.name ?? ""}`}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Tersinkron otomatis ke kasir POS dan halaman checkout Storefront publik.
        </p>
      </header>

      {feedback ? (
        <div role={feedback.kind === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-xs font-medium ${feedback.kind === "error" ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]" : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"}`}>
          {feedback.text}
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Kode *</span>
                <input required maxLength={40} placeholder="mis. QRIS-STATIS" value={code} onChange={(e) => setCode(e.target.value)} className={`${inputCls} font-mono`} />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Nama Tampilan *</span>
                <input required maxLength={120} placeholder="mis. QRIS Oven Ibu" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
              </label>
              <div className="space-y-1.5 text-xs font-semibold text-[var(--text)] sm:col-span-2">
                <span>Jenis Kanal *</span>
                <CraftSelect value={channelType} onChange={setChannelType} options={PAYMENT_CHANNEL_OPTIONS} />
              </div>
              {showBankFields ? (
                <>
                  <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                    <span>Nomor Rekening / NMID</span>
                    <input maxLength={80} placeholder="mis. 1234567890" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
                    <span>Nama Pemilik Rekening / Merchant</span>
                    <input maxLength={120} placeholder="mis. CV Oven Ibu Bakery" value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} className={inputCls} />
                  </label>
                </>
              ) : null}
            </div>

            <div className="space-y-2.5 pt-1 text-xs">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
                <input type="checkbox" checked={isOfflineAllowed} onChange={(e) => setIsOfflineAllowed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                <span>
                  <span className="block font-semibold text-[var(--text)]">Izinkan di Mode POS Luring (SP-10)</span>
                  <span className="text-[var(--text-muted)]">Hanya aktifkan untuk Tunai, QRIS Statis, atau Transfer Manual.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
                <input type="checkbox" checked={requiresManual} onChange={(e) => setRequiresManual(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
                <span>
                  <span className="block font-semibold text-[var(--text)]">Wajib Verifikasi Bukti Transfer Manual</span>
                  <span className="text-[var(--text-muted)]">Pesanan online akan masuk status Menunggu Verifikasi hingga kasir menyetujui bukti bayar.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 px-1">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                <span className="font-semibold text-[var(--text)]">Aktif digunakan</span>
              </label>
            </div>
          </section>

          {showQrisUpload ? (
            <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
              <h2 className="text-sm font-bold text-[var(--text)]">Gambar QRIS Statis</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Unggah gambar QRIS beresolusi jelas (JPEG/PNG/WebP maks. 5 MB). Disimpan dengan kunci UUID immutable agar cache CDN selalu segar.
              </p>
              <TenantImageUploadField
                auth={auth}
                mediaKind="STATIC_QRIS"
                selectedAssetId={qrisAssetId}
                visibility="public_media_assets"
                valueUrl={qrisUrl}
                valueLabel="Gambar QRIS Statis"
                helperText="Format JPEG, PNG, atau WebP resolusi tinggi agar QR selalu tajam."
                optimizeWebP={false}
                onUpload={(file, onProgress) => uploadPublicImage(auth, file, "STATIC_QRIS", onProgress)}
                onUploaded={(res) => {
                  setQrisAssetId(res.id);
                  setQrisUrl(res.url);
                }}
                onRemove={() => {
                  setQrisAssetId(null);
                  setQrisUrl(null);
                }}
              />
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text)]">
                <CreditCard className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                Ringkasan Kanal
              </span>
              <StatusBadge label={isActive ? "Aktif" : "Nonaktif"} tone={isActive ? "success" : "neutral"} dot />
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Kode</dt>
                <dd className="font-mono font-bold text-[var(--primary)]">{code.trim() || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Kanal</dt>
                <dd className="text-right font-semibold text-[var(--text)]">{labelEnumValue(channelType)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Mode Luring</dt>
                <dd>{isOfflineAllowed ? "Ya" : "Tidak"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Verifikasi Manual</dt>
                <dd>{requiresManual ? "Wajib" : "Tidak"}</dd>
              </div>
            </dl>
            <div className="flex flex-col gap-2 pt-2">
              <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10 w-full">
                {saveMut.isPending ? "Menyimpan..." : mode === "create" ? "Simpan Metode Bayar" : "Simpan Perubahan"}
              </ActionButton>
              <Link href="/masters?tab=payment-methods" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">
                Batal
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </form>
  );
}
