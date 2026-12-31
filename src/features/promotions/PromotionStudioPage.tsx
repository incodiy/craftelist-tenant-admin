"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActionButton,
  EmptyState,
  ErrorState,
  FeedbackBanner,
  Maximize2,
  Minimize2,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { PageHeader } from "@/components/PageHeader";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { addDaysToIsoDate } from "@/lib/date-utils";
import { getPosTenantProfile } from "@/lib/pos-api";
import {
  checkPromoCode,
  createPromotion,
  getMyRbacPermissions,
  getPromotion,
  updatePromotion,
  type BundleItemDto,
  type PromoChannelScope,
  type PromoType,
} from "@/lib/promotions-api";
import { useTenantContextStore } from "@/stores/tenant-context";
import { getTodayIsoInTimezone } from "@/features/pos/pos-utils";
import { PromoBundleItemPickerModal } from "./PromoBundleItemPickerModal";
import { PromoStudioFormSections } from "./PromoStudioFormSections";
import { PromoStudioSidebar } from "./PromoStudioSidebar";

export function PromotionStudioPage({ promotionId }: { promotionId?: string }) {
  const isEdit = Boolean(promotionId);
  const router = useRouter();
  const searchParams = useSearchParams();
  const duplicateFromId = !isEdit ? searchParams.get("duplicate") : null;
  const qc = useQueryClient();
  const { accessToken, activeTenantId, hydrate } = useTenantContextStore();
  useEffect(() => { hydrate(); }, [hydrate]);
  const auth = { token: accessToken, tenantId: activeTenantId };
  const enabled = Boolean(accessToken && activeTenantId);

  const { outlets, isError: outletsErr, refetch: refetchOutlets } = useActiveOutlet();
  const rbacQuery = useQuery({ queryKey: ["rbac-me", activeTenantId], queryFn: () => getMyRbacPermissions(auth), enabled });
  const profileQuery = useQuery({ queryKey: ["tenant-profile", activeTenantId], queryFn: () => getPosTenantProfile(auth), enabled, staleTime: 5 * 60_000 });
  const tenantTz = profileQuery.data?.data?.timezone || "Asia/Jakarta";
  const todayIso = useMemo(() => getTodayIsoInTimezone(tenantTz), [tenantTz]);

  const sourceId = promotionId || duplicateFromId || undefined;
  const detailQuery = useQuery({
    queryKey: ["promotion-detail", activeTenantId, sourceId],
    queryFn: () => getPromotion(auth, sourceId!),
    enabled: Boolean(enabled && sourceId),
  });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [promoType, setPromoType] = useState<PromoType>("PERCENT");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrder, setMinOrder] = useState("50000");
  const [hasMaxDisc, setHasMaxDisc] = useState(false);
  const [maxDisc, setMaxDisc] = useState("25000");
  const [unlimitedQuota, setUnlimitedQuota] = useState(false);
  const [quotaTotal, setQuotaTotal] = useState("100");
  const [hasCustomerLimit, setHasCustomerLimit] = useState(false);
  const [maxUsesCustomer, setMaxUsesCustomer] = useState("1");
  const [channelScope, setChannelScope] = useState<PromoChannelScope>("ALL");
  const [outletId, setOutletId] = useState("");
  const [validFrom, setValidFrom] = useState(todayIso);
  const [validUntil, setValidUntil] = useState(() => addDaysToIsoDate(todayIso, 30));
  const [bundleMinQty, setBundleMinQty] = useState("2");
  const [bundleItems, setBundleItems] = useState<BundleItemDto[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setIsFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  useEffect(() => {
    const src = detailQuery.data?.data;
    if (!src || initialized) return;
    setTitle(src.title ?? "");
    setDescription(src.description ?? "");
    setCode(isEdit ? src.code : `${src.code}_COPY`.slice(0, 40));
    setPromoType(src.promo_type);
    setDiscountValue(String(Number(src.discount_value)));
    setMinOrder(String(Number(src.min_order_amount)));
    setHasMaxDisc(Boolean(src.max_discount_amount));
    setMaxDisc(src.max_discount_amount ? String(Number(src.max_discount_amount)) : "25000");
    setUnlimitedQuota(src.quota_total == null);
    setQuotaTotal(src.quota_total != null ? String(src.quota_total) : "100");
    setHasCustomerLimit(Boolean(src.max_uses_per_customer));
    setMaxUsesCustomer(src.max_uses_per_customer ? String(src.max_uses_per_customer) : "1");
    setChannelScope(src.channel_scope);
    setOutletId(src.outlet_id ?? "");
    setValidFrom(src.valid_from.slice(0, 10));
    setValidUntil(src.valid_until.slice(0, 10));
    setBundleMinQty(String(src.bundle_min_qty || 2));
    setBundleItems(src.bundle_items ?? []);
    setIsActive(src.is_active);
    setInitialized(true);
  }, [detailQuery.data, initialized, isEdit]);

  const codeTrim = code.trim().toUpperCase();
  const codeCheckQuery = useQuery({
    queryKey: ["promo-code-check", activeTenantId, codeTrim, promotionId ?? "new"],
    queryFn: () => checkPromoCode(auth, codeTrim, isEdit ? promotionId : undefined),
    enabled: Boolean(enabled && !isEdit && codeTrim.length >= 3),
    staleTime: 5_000,
  });

  const perms = rbacQuery.data?.data;
  const canGlobal = Boolean(perms?.can_manage_global);
  const canOutlet = Boolean(perms?.can_manage_outlet || canGlobal);
  const visibleOutlets = useMemo(() => {
    const assigned = perms?.assigned_outlet_ids ?? [];
    if (canGlobal || assigned.length === 0) return outlets;
    return outlets.filter((o) => assigned.includes(o.id));
  }, [outlets, perms, canGlobal]);

  useEffect(() => {
    if (!isEdit && !canGlobal && !outletId && visibleOutlets[0]) setOutletId(visibleOutlets[0].id);
  }, [isEdit, canGlobal, outletId, visibleOutlets]);

  const saveMut = useMutation({
    mutationFn: () => {
      const fromIso = `${validFrom}T00:00:00Z`;
      const untilIso = `${validUntil}T23:59:59Z`;
      const itemsPayload = promoType === "BUNDLE"
        ? bundleItems.map((b) => ({ product_variant_id: b.product_variant_id, required_qty: b.required_qty }))
        : [];
      if (isEdit && promotionId) {
        return updatePromotion(auth, promotionId, {
          outlet_id: outletId || null,
          apply_all_outlets: !outletId,
          title: title.trim() || null,
          description: description.trim() || null,
          discount_value: discountValue.trim() || "0",
          min_order_amount: minOrder.trim() || "0",
          max_discount_amount: promoType === "PERCENT" && hasMaxDisc ? maxDisc.trim() : undefined,
          clear_max_discount: promoType !== "PERCENT" || !hasMaxDisc,
          max_uses_per_customer: hasCustomerLimit ? Number(maxUsesCustomer || 1) : null,
          clear_max_uses_per_customer: !hasCustomerLimit,
          channel_scope: channelScope,
          bundle_min_qty: Math.max(2, Math.round(Number(bundleMinQty || 2))),
          bundle_items: promoType === "BUNDLE" ? itemsPayload : undefined,
          quota_total: unlimitedQuota ? null : Math.max(1, Math.round(Number(quotaTotal || 1))),
          clear_quota_total: unlimitedQuota,
          valid_from: fromIso,
          valid_until: untilIso,
          is_active: isActive,
        });
      }
      return createPromotion(auth, {
        outlet_id: outletId || null,
        title: title.trim() || null,
        description: description.trim() || null,
        code: codeTrim,
        promo_type: promoType,
        discount_value: discountValue.trim() || "0",
        min_order_amount: minOrder.trim() || "0",
        max_discount_amount: promoType === "PERCENT" && hasMaxDisc ? maxDisc.trim() : undefined,
        max_uses_per_customer: hasCustomerLimit ? Number(maxUsesCustomer || 1) : null,
        channel_scope: channelScope,
        bundle_min_qty: Math.max(2, Math.round(Number(bundleMinQty || 2))),
        bundle_items: itemsPayload,
        quota_total: unlimitedQuota ? null : Math.max(1, Math.round(Number(quotaTotal || 1))),
        valid_from: fromIso,
        valid_until: untilIso,
        is_active: isActive,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["promotions"] });
      void qc.invalidateQueries({ queryKey: ["promotion-summary"] });
      router.push("/promotions");
    },
    onError: (e) => setFeedback({ kind: "error", text: e instanceof Error ? e.message : "Gagal menyimpan promo." }),
  });

  if (!enabled) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Sesi tenant belum aktif" description="Masuk terlebih dahulu untuk mengelola promo." />
        <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--on-primary)]">Masuk →</Link>
      </SurfaceCard>
    );
  }
  if (rbacQuery.isSuccess && !canOutlet) {
    return (
      <SurfaceCard className="mx-auto max-w-lg p-6">
        <EmptyState title="Akses Terbatas" description="Peran akun Anda hanya memiliki akses baca promo. Hubungi Pemilik Usaha untuk mengubah hak akses di Pengaturan Staf & RBAC." />
        <Link href="/promotions" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)]">← Kembali</Link>
      </SurfaceCard>
    );
  }

  const prof = profileQuery.data?.data;
  const checkData = codeCheckQuery.data?.data;

  return (
    <form
      onSubmit={(e: FormEvent) => { e.preventDefault(); saveMut.mutate(); }}
      className={isFullscreen ? "fixed inset-0 z-40 space-y-4 overflow-y-auto bg-[var(--canvas)] p-4 sm:p-6" : "space-y-4"}
    >
      <div className="sticky top-0 z-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-4 py-3 shadow-sm backdrop-blur">
        <PageHeader
          title={isEdit ? `Edit Promo ${code || ""}` : "Promo Studio Baru"}
          subtitle="Konfigurasi voucher, paket bundling spesifik, dan simulasi dampak margin HPP real-time."
          backHref="/promotions"
          backLabel="Kembali ke Daftar Promo"
          actions={
            <>
              <button type="button" onClick={() => setIsFullscreen((v) => !v)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]">
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {isFullscreen ? "Keluar" : "Layar Penuh"}
              </button>
              <ActionButton type="submit" disabled={saveMut.isPending || (!isEdit && checkData?.available === false)} className="min-h-10">
                {saveMut.isPending ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Terbitkan Promo"}
              </ActionButton>
            </>
          }
        />
      </div>

      {outletsErr ? <ErrorState message="Gagal memuat daftar cabang." onRetry={() => void refetchOutlets()} /> : null}
      {detailQuery.isError ? <ErrorState message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} /> : null}
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <PromoStudioFormSections
          isEdit={isEdit} canGlobal={canGlobal} visibleOutlets={visibleOutlets}
          title={title} description={description} code={code} codeTrim={codeTrim} checkData={checkData}
          promoType={promoType} discountValue={discountValue} minOrder={minOrder}
          hasMaxDisc={hasMaxDisc} maxDisc={maxDisc} bundleMinQty={bundleMinQty} bundleItems={bundleItems}
          outletId={outletId} channelScope={channelScope} validFrom={validFrom} validUntil={validUntil}
          unlimitedQuota={unlimitedQuota} quotaTotal={quotaTotal} hasCustomerLimit={hasCustomerLimit}
          maxUsesCustomer={maxUsesCustomer} isActive={isActive}
          onSetTitle={setTitle} onSetDescription={setDescription} onSetCode={setCode}
          onSetPromoType={setPromoType} onSetDiscountValue={setDiscountValue} onSetMinOrder={setMinOrder}
          onSetHasMaxDisc={setHasMaxDisc} onSetMaxDisc={setMaxDisc} onSetBundleMinQty={setBundleMinQty}
          onUpdateBundleQty={(idx, qty) => setBundleItems((prev) => prev.map((x, i) => (i === idx ? { ...x, required_qty: qty } : x)))}
          onRemoveBundleItem={(idx) => setBundleItems((prev) => prev.filter((_, i) => i !== idx))}
          onOpenPicker={() => setPickerOpen(true)} onSetOutletId={setOutletId} onSetChannelScope={setChannelScope}
          onSetValidFrom={setValidFrom} onSetValidUntil={setValidUntil} onSetUnlimitedQuota={setUnlimitedQuota}
          onSetQuotaTotal={setQuotaTotal} onSetHasCustomerLimit={setHasCustomerLimit}
          onSetMaxUsesCustomer={setMaxUsesCustomer} onSetIsActive={setIsActive}
        />

        <aside className="xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto xl:pr-1">
          <PromoStudioSidebar
            auth={auth} tenantId={activeTenantId} canViewMargin={Boolean(perms?.can_view_margin)}
            code={codeTrim} title={title} description={description} promoType={promoType}
            discountValue={Number(discountValue) || 0} minOrderAmount={Number(minOrder) || 0}
            maxDiscountAmount={promoType === "PERCENT" && hasMaxDisc ? Number(maxDisc) || null : null}
            bundleMinQty={Math.max(2, Number(bundleMinQty) || 2)} bundleSkuCount={bundleItems.length}
            quotaTotal={unlimitedQuota ? null : Number(quotaTotal) || null} channelScope={channelScope}
            validUntil={validUntil} taxEnabled={Boolean(prof?.tax_enabled)}
            taxRatePct={Number(prof?.tax_rate_pct ?? 0)} serviceChargePct={Number(prof?.service_charge_pct ?? 0)}
            bundleVariantIds={bundleItems.map((b) => b.product_variant_id)}
          />
        </aside>
      </div>

      <PromoBundleItemPickerModal
        open={pickerOpen} auth={auth} tenantId={activeTenantId}
        selectedIds={bundleItems.map((b) => b.product_variant_id)}
        onClose={() => setPickerOpen(false)}
        onPick={(item) => setBundleItems((prev) => [...prev, {
          product_variant_id: item.product_variant_id, sku_code: item.sku_code,
          product_name: item.product_name, variant_name: item.variant_name, required_qty: "1",
        }])}
      />
    </form>
  );
}
