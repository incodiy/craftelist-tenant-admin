"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useEffect, useState, type FormEvent } from "react";
import {
  ActionButton,
  CraftSelect,
  DetailDrawer,
  ErrorState,
  SkeletonBlock,
} from "@craftelist/ui/primitives";

const CraftEditor = dynamic(
  () => import("@craftelist/ui").then((m) => m.CraftEditor),
  { ssr: false, loading: () => <SkeletonBlock className="h-36 w-full" /> },
);
import { TenantImageUploadField } from "@/components/TenantImageUploadField";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listProducts } from "@/lib/f3-api";
import { ALLOWED_PUBLIC_IMAGE_MIMES, uploadPublicImage } from "@/lib/media-api";
import {
  promoteProductPlan,
  type PromotePlanResponseDto,
} from "@/lib/product-studio-api";
import { NUM_INPUT_CLS, TEXT_INPUT_CLS } from "./plan-helpers";

interface PlanPromoteModalProps {
  open: boolean;
  planId: string;
  planName: string;
  scenarioId: string;
  scenarioName: string;
  suggestedPrice: string;
  initialImageAssetId?: string | null;
  initialImageUrl?: string | null;
  auth: TenantAuthOptions;
  onClose: () => void;
  onPromoted: (res: PromotePlanResponseDto) => void;
}

export function PlanPromoteModal({
  open,
  planId,
  planName,
  scenarioId,
  scenarioName,
  suggestedPrice,
  initialImageAssetId = null,
  initialImageUrl = null,
  auth,
  onClose,
  onPromoted,
}: PlanPromoteModalProps) {
  const [mode, setMode] = useState<"NEW_PRODUCT" | "ADD_VARIANT">("NEW_PRODUCT");
  const [targetProductId, setTargetProductId] = useState("");
  const [productName, setProductName] = useState(planName);
  const [productSlug, setProductSlug] = useState("");
  const [descriptionHtml, setDescriptionHtml] = useState("");
  const [variantName, setVariantName] = useState(scenarioName);
  const [skuCode, setSkuCode] = useState("");
  const [chosenPrice, setChosenPrice] = useState(suggestedPrice);
  const [isPublished, setIsPublished] = useState(false);
  const [imageAssetId, setImageAssetId] = useState<string | null>(initialImageAssetId);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setImageAssetId(initialImageAssetId ?? null);
    setImageUrl(initialImageUrl ?? null);
  }, [open, initialImageAssetId, initialImageUrl]);

  const productsQ = useQuery({
    queryKey: ["tenant", "products", auth.tenantId, "all"],
    queryFn: () => listProducts(auth),
    enabled: open && mode === "ADD_VARIANT" && Boolean(auth.token && auth.tenantId),
  });

  const promoteMut = useMutation({
    mutationFn: () => {
      if (!skuCode.trim()) throw new Error("Kode SKU varian wajib diisi.");
      if (!variantName.trim()) throw new Error("Nama varian wajib diisi.");
      if (!chosenPrice.trim() || Number(chosenPrice) <= 0) {
        throw new Error("Harga jual final harus lebih dari Rp 0.");
      }
      if (mode === "ADD_VARIANT" && !targetProductId) {
        throw new Error("Pilih produk tujuan terlebih dahulu.");
      }
      return promoteProductPlan(auth, planId, {
        scenario_id: scenarioId,
        mode,
        target_product_id: mode === "ADD_VARIANT" ? targetProductId : null,
        product_name: mode === "NEW_PRODUCT" ? productName.trim() : undefined,
        product_slug: mode === "NEW_PRODUCT" && productSlug.trim() ? productSlug.trim() : undefined,
        description_html: mode === "NEW_PRODUCT" && descriptionHtml.trim() ? descriptionHtml : undefined,
        variant_name: variantName.trim(),
        sku_code: skuCode.trim().toUpperCase(),
        chosen_selling_price: chosenPrice.trim(),
        image_asset_id: imageAssetId,
        is_published_storefront: mode === "NEW_PRODUCT" ? isPublished : undefined,
      });
    },
    onSuccess: (res) => {
      if (res?.data) onPromoted(res.data);
      onClose();
    },
    onError: (err) => {
      setErrMsg(err instanceof Error ? err.message : "Gagal meluncurkan rencana produk.");
    },
  });

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      title="Luncurkan ke Katalog Aktif"
      subtitle={`Membuat produk/varian, item FINISHED_GOOD, dan resep aktif dari skenario "${scenarioName}" dalam 1 transaksi atomik.`}
    >
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setErrMsg(null);
          promoteMut.mutate();
        }}
        className="space-y-4"
      >
        {errMsg ? (
          <div role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-fg)]">
            {errMsg}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("NEW_PRODUCT")}
            className={`min-h-10 rounded-xl border px-3 text-xs font-semibold transition ${
              mode === "NEW_PRODUCT"
                ? "border-[var(--primary)] bg-[var(--primary)]/12 text-[var(--primary)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
            }`}
          >
            Produk Baru
          </button>
          <button
            type="button"
            onClick={() => setMode("ADD_VARIANT")}
            className={`min-h-10 rounded-xl border px-3 text-xs font-semibold transition ${
              mode === "ADD_VARIANT"
                ? "border-[var(--primary)] bg-[var(--primary)]/12 text-[var(--primary)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
            }`}
          >
            Tambah Varian ke Produk Eksisting
          </button>
        </div>

        {mode === "ADD_VARIANT" ? (
          <div className="space-y-2">
            {productsQ.isError ? (
              <ErrorState message={productsQ.error.message} onRetry={() => void productsQ.refetch()} />
            ) : null}
            <CraftSelect
              id="promote-target-product"
              label="Pilih Produk Induk Eksisting *"
              value={targetProductId}
              onChange={setTargetProductId}
              placeholder="Pilih produk..."
              options={(productsQ.data?.data ?? []).map((p) => ({
                value: p.id,
                label: `${p.name} (${p.variants.length} varian)`,
              }))}
            />
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-semibold">
                <span>Nama Produk Baru *</span>
                <input required value={productName} onChange={(e) => setProductName(e.target.value)} className={TEXT_INPUT_CLS} />
              </label>
              <label className="space-y-1 text-xs font-semibold">
                <span>Slug URL (opsional)</span>
                <input value={productSlug} onChange={(e) => setProductSlug(e.target.value)} placeholder="otomatis dari nama" className={`${TEXT_INPUT_CLS} font-mono`} />
              </label>
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text)]">Deskripsi Produk</span>
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <CraftEditor
                  height={160}
                  initialContent={descriptionHtml}
                  onChange={({ html }) => setDescriptionHtml(html)}
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              <span>Langsung tayangkan di Storefront publik</span>
            </label>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1 text-xs font-semibold">
            <span>Kode SKU Varian *</span>
            <input required value={skuCode} onChange={(e) => setSkuCode(e.target.value)} placeholder="BRW-PRM-01" className={`${TEXT_INPUT_CLS} font-mono uppercase`} />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Nama Varian *</span>
            <input required value={variantName} onChange={(e) => setVariantName(e.target.value)} className={TEXT_INPUT_CLS} />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Harga Jual Final (Rp) *</span>
            <input required value={chosenPrice} onChange={(e) => setChosenPrice(e.target.value)} className={NUM_INPUT_CLS} />
          </label>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[var(--text)]">Foto Produk (Opsional)</p>
          <TenantImageUploadField
            auth={auth}
            mediaKind="PRODUCT_IMAGE"
            selectedAssetId={imageAssetId}
            visibility="public_media_assets"
            valueUrl={imageUrl}
            valueLabel={variantName || planName}
            maxFileSizeMB={5}
            allowedMimeTypes={[...ALLOWED_PUBLIC_IMAGE_MIMES]}
            onUpload={(file, onProg) => uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProg)}
            onUploaded={(res) => { setImageAssetId(res.id); setImageUrl(res.url); }}
            onRemove={() => { setImageAssetId(null); setImageUrl(null); }}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
          <button type="button" onClick={onClose} className="h-10 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold">
            Batal
          </button>
          <ActionButton type="submit" disabled={promoteMut.isPending} className="h-10">
            {promoteMut.isPending ? "Meluncurkan..." : "Konfirmasi Luncurkan"}
          </ActionButton>
        </div>
      </form>
    </DetailDrawer>
  );
}
