"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { CraftTable, type CraftTableProps } from "@craftelist/ui/table";
import {
  ActionButton,
  CraftSelect,
  EmptyState,
  ErrorState,
  MoneyText,
  SkeletonBlock,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import {
  createPromotion,
  deletePromotion,
  listPromotions,
  togglePromotionActive,
  type PromoType,
  type PromotionRecord,
} from "@/lib/f6b-api";
import { useTenantContextStore } from "@/stores/tenant-context";

type PromoRow = PromotionRecord & Record<string, unknown>;

export function PromotionsManager() {
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => {
    hydrate();
  }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };

  const [code, setCode] = useState("");
  const [promoType, setPromoType] = useState<PromoType>("PERCENT");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrder, setMinOrder] = useState("50000");
  const [quotaTotal, setQuotaTotal] = useState("100");
  const [validDays, setValidDays] = useState("30");
  const [msg, setMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["promotions", activeTenantId],
    queryFn: () => listPromotions(auth),
    enabled: Boolean(accessToken && activeTenantId),
  });

  const createMut = useMutation({
    mutationFn: () => {
      const now = new Date();
      const until = new Date(now.getTime() + Math.max(1, Number(validDays || 30)) * 86400000);
      return createPromotion(auth, {
        code: code.trim().toUpperCase(),
        promo_type: promoType,
        discount_value: discountValue.trim(),
        min_order_amount: minOrder.trim() || "0",
        quota_total: quotaTotal.trim() ? Number(quotaTotal) : null,
        valid_from: now.toISOString(),
        valid_until: until.toISOString(),
        is_active: true,
      });
    },
    onSuccess: () => {
      setCode("");
      setMsg("Promo / voucher berhasil dibuat.");
      void qc.invalidateQueries({ queryKey: ["promotions"] });
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Gagal membuat promo."),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) => togglePromotionActive(auth, id, next),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["promotions"] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deletePromotion(auth, id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["promotions"] }),
  });

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard className="p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola promo & voucher." />
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold underline">Buka Halaman Login</Link>
      </SurfaceCard>
    );
  }
  if (query.isLoading) return <SkeletonBlock className="h-48 w-full" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  const PROMO_TYPE_LABELS: Record<string, string> = {
    PERCENT: "Persentase",
    FIXED_AMOUNT: "Nominal Tetap",
    BUNDLE: "Bundling",
  };
  const rows = query.data?.data ?? [];
  const columns: CraftTableProps<PromoRow>["columns"] = [
    { key: "code", label_id: "Kode", label_en: "Code", render: (v) => <span className="font-mono font-bold text-[var(--primary)]">{String(v)}</span> },
    {
      key: "promo_type",
      label_id: "Tipe",
      label_en: "Type",
      render: (v) => (
        <span className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text)]">
          {PROMO_TYPE_LABELS[String(v ?? "")] ?? String(v ?? "")}
        </span>
      ),
    },
    {
      key: "discount_value",
      label_id: "Diskon",
      label_en: "Discount",
      render: (v, row) =>
        row.promo_type === "PERCENT" ? (
          <span className="font-mono tabular-nums">{Number(v)}%</span>
        ) : (
          <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />
        ),
    },
    {
      key: "min_order_amount",
      label_id: "Min. Belanja",
      label_en: "Min. Order",
      render: (v) => <MoneyText value={String(v ?? "0")} className="font-mono tabular-nums" />,
    },
    {
      key: "quota_used",
      label_id: "Kuota",
      label_en: "Quota",
      render: (v, row) => (
        <span className="font-mono tabular-nums">
          {String(v ?? 0)} / {row.quota_total ?? "∞"}
        </span>
      ),
    },
    {
      key: "is_active",
      label_id: "Status",
      label_en: "Status",
      render: (v) => <StatusBadge label={v ? "Aktif" : "Nonaktif"} tone={v ? "success" : "neutral"} dot />,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Promo, Voucher &amp; Paket Bundling</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Kelola kode diskon untuk kasir dan toko online dengan penguncian kuota otomatis.
        </p>
      </div>

      <SurfaceCard className="p-4">
        <h2 className="mb-3 text-base font-bold">Buat Promo / Voucher Baru</h2>
        {msg ? <p className="mb-2 text-xs text-[var(--text-muted)]">{msg}</p> : null}
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="grid gap-3 text-sm md:grid-cols-6"
        >
          <input required placeholder="Kode (mis. HEMAT10)" value={code} onChange={(e) => setCode(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 font-mono uppercase" />
          <CraftSelect
            id="promo-type"
            value={promoType}
            onChange={(v) => setPromoType(v as PromoType)}
            options={[
              { value: "PERCENT", label: "Persentase (%)" },
              { value: "FIXED_AMOUNT", label: "Nominal (Rp)" },
              { value: "BUNDLE", label: "Bundling (Min 2 Item)" },
            ]}
          />
          <input required type="number" min="1" placeholder="Nilai Diskon" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 font-mono tabular-nums" />
          <input type="number" min="0" placeholder="Min. Belanja (Rp)" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 font-mono tabular-nums" />
          <input type="number" min="1" placeholder="Kuota" value={quotaTotal} onChange={(e) => setQuotaTotal(e.target.value)} className="rounded-lg border border-[var(--border)] px-3 py-2 font-mono tabular-nums" />
          <div className="flex gap-2">
            <input type="number" min="1" title="Masa berlaku (hari)" value={validDays} onChange={(e) => setValidDays(e.target.value)} className="w-20 rounded-lg border border-[var(--border)] px-2 py-2 font-mono tabular-nums" />
            <ActionButton type="submit" disabled={createMut.isPending} className="flex-1">
              {createMut.isPending ? "..." : "Buat"}
            </ActionButton>
          </div>
        </form>
      </SurfaceCard>

      <SurfaceCard className="p-4">
        {rows.length === 0 ? (
          <EmptyState title="Belum ada promo aktif" description="Buat kode voucher persen, nominal tetap, atau paket bundling hampers di atas." />
        ) : (
          <CraftTable<PromoRow>
            tableId="tenant-promotions-table"
            tier="enterprise"
            language="id"
            data={rows as PromoRow[]}
            columns={columns}
            actions={(row) => (
              <div className="flex flex-nowrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleMut.mutate({ id: String(row.id), next: !row.is_active })}
                  className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:bg-[var(--surface-elevated)]"
                >
                  {row.is_active ? "Nonaktifkan" : "Aktifkan"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteMut.mutate(String(row.id))}
                  className="h-8 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-bg)]/50 px-2.5 text-[11px] font-semibold text-[var(--danger-fg)] transition hover:bg-[var(--danger-bg)]"
                >
                  Hapus
                </button>
              </div>
            )}
          />
        )}
      </SurfaceCard>
    </div>
  );
}
