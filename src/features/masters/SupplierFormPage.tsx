"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  ArrowLeft,
  EmptyState,
  ErrorState,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
  Truck,
} from "@craftelist/ui/primitives";
import {
  createMasterRecord,
  getSupplierDetail,
  updateMasterRecord,
} from "@/lib/masters-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { canManageMasters, diffMasterPatch } from "./masters-config";
import { SupplierPricesSection } from "./SupplierPricesSection";

type FeedbackState = { kind: "success" | "error"; text: string } | null;

export function SupplierFormPage({
  mode,
  supplierId,
}: {
  mode: "create" | "edit";
  supplierId?: string;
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
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [terms, setTerms] = useState("0");
  const [initialized, setInitialized] = useState(mode === "create");
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const detailQ = useQuery({
    queryKey: ["tenant", "supplier-detail", activeTenantId, supplierId],
    queryFn: () => getSupplierDetail(auth, supplierId!),
    enabled: Boolean(mode === "edit" && supplierId && accessToken && activeTenantId),
  });

  useEffect(() => {
    if (mode === "edit" && detailQ.data?.data && !initialized) {
      const d = detailQ.data.data;
      setCode(d.code);
      setName(d.name);
      setContactName(d.contact_name ?? "");
      setPhone(d.phone ?? "");
      setAddress(d.address ?? "");
      setTerms(String(d.default_payment_terms_days ?? 0));
      setInitialized(true);
    }
  }, [mode, detailQ.data, initialized]);

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!code.trim()) throw new Error("Kode pemasok wajib diisi.");
      if (!name.trim()) throw new Error("Nama pemasok wajib diisi.");
      const termsNum = Number(terms || "0");
      if (!Number.isInteger(termsNum) || termsNum < 0) {
        throw new Error("Termin pembayaran harus bilangan bulat 0 atau lebih.");
      }
      const nextPayload = {
        code: code.trim(),
        name: name.trim(),
        contact_name: contactName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        default_payment_terms_days: termsNum,
      };
      if (mode === "create") {
        return createMasterRecord(auth, "suppliers", nextPayload);
      }
      const d = detailQ.data?.data;
      if (!d) throw new Error("Data pemasok belum dimuat.");
      const prev = {
        code: d.code,
        name: d.name,
        contact_name: d.contact_name ?? "",
        phone: d.phone ?? "",
        address: d.address ?? "",
        default_payment_terms_days: d.default_payment_terms_days ?? 0,
      };
      const patch = diffMasterPatch(prev, nextPayload);
      if (Object.keys(patch).length === 0) {
        throw new Error("Tidak ada perubahan untuk disimpan.");
      }
      return updateMasterRecord(auth, "suppliers", d.id, patch);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenant", "masters"] });
      void qc.invalidateQueries({ queryKey: ["tenant", "supplier-detail"] });
      router.push("/masters?tab=suppliers");
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan pemasok.",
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
        <EmptyState title="Akses Terbatas" description="Hanya Pemilik Usaha atau Admin Outlet yang dapat mengelola pemasok." />
        <Link href="/masters?tab=suppliers" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)]">
          Kembali ke Master Data
        </Link>
      </SurfaceCard>
    );
  }

  if (mode === "edit" && detailQ.isLoading) return <SkeletonBlock className="h-[360px] w-full rounded-2xl" />;
  if (mode === "edit" && detailQ.isError) return <ErrorState message={detailQ.error.message} onRetry={() => void detailQ.refetch()} />;

  const inputCls =
    "min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20";

  return (
    <div className="space-y-5">
    <form
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFeedback(null);
        saveMut.mutate();
      }}
      className="space-y-5"
    >
      <header className="space-y-1">
        <Link href="/masters?tab=suppliers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Master Pemasok
        </Link>
        <h1 className="text-2xl font-bold text-[var(--text)]">
          {mode === "create" ? "Tambah Pemasok Baru" : `Edit Pemasok — ${detailQ.data?.data.name ?? ""}`}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Catat detail kontak, alamat pengiriman, dan termin jatuh tempo default untuk pembelian bahan baku.
        </p>
      </header>

      {feedback ? (
        <div role={feedback.kind === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-xs font-medium ${feedback.kind === "error" ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]" : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"}`}>
          {feedback.text}
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Kode Pemasok *</span>
              <input required maxLength={40} placeholder="mis. SUP-04" value={code} onChange={(e) => setCode(e.target.value)} className={`${inputCls} font-mono`} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Nama Pemasok *</span>
              <input required maxLength={160} placeholder="mis. PT Bogasari Distributor" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Nama Kontak (PIC)</span>
              <input maxLength={120} placeholder="mis. Pak Hendra" value={contactName} onChange={(e) => setContactName(e.target.value)} className={inputCls} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Nomor Telepon / WhatsApp</span>
              <input maxLength={30} placeholder="mis. 081234567890" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text)] sm:col-span-2">
              <span>Alamat Lengkap</span>
              <textarea rows={3} maxLength={500} placeholder="Jalan, kota, catatan pengiriman..." value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20" />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>Termin Pembayaran Default (hari)</span>
              <input type="number" min={0} value={terms} onChange={(e) => setTerms(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
            </label>
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text)]">
                <Truck className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                Ringkasan Vendor
              </span>
              <StatusBadge label={Number(terms || 0) === 0 ? "Tunai" : `TEMPO ${terms} hr`} tone={Number(terms || 0) === 0 ? "success" : "warning"} />
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Kode</dt>
                <dd className="font-mono font-bold text-[var(--primary)]">{code.trim() || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Nama</dt>
                <dd className="max-w-[160px] truncate text-right font-semibold text-[var(--text)]">{name.trim() || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">PIC</dt>
                <dd className="text-right text-[var(--text)]">{contactName.trim() || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--text-muted)]">Telepon</dt>
                <dd className="font-mono tabular-nums text-[var(--text)]">{phone.trim() || "—"}</dd>
              </div>
            </dl>
            <div className="flex flex-col gap-2 pt-2">
              <ActionButton type="submit" disabled={saveMut.isPending} className="min-h-10 w-full">
                {saveMut.isPending ? "Menyimpan..." : mode === "create" ? "Simpan Pemasok" : "Simpan Perubahan"}
              </ActionButton>
              <Link href="/masters?tab=suppliers" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)]">
                Batal
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </form>
    {mode === "edit" && supplierId && (!activeRole || activeRole.toUpperCase() === "OWNER") ? (
      <SupplierPricesSection supplierId={supplierId} auth={auth} />
    ) : null}
    </div>
  );
}
