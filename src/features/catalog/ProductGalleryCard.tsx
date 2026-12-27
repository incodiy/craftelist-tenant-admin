"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CraftMediaProvider } from "@craftelist/ui/media";
import { ActionButton, ErrorState, SkeletonBlock, SurfaceCard } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { listPublicMedia, uploadPublicImage } from "@/lib/media-api";
import { listProductImages, replaceProductImages } from "@/lib/media-gallery-api";

const CraftMultiImageGallery = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftMultiImageGallery),
  { ssr: false },
);

export function ProductGalleryCard({
  auth,
  productId,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  productId: string;
  onFeedback: (msg: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const enabled = Boolean(auth.token && auth.tenantId && productId);
  const [urls, setUrls] = useState<string[]>([]);
  const [urlToAssetId, setUrlToAssetId] = useState<Map<string, string>>(new Map());
  const [dirty, setDirty] = useState(false);

  const galleryQ = useQuery({
    queryKey: ["tenant", "product-images", auth.tenantId, productId],
    queryFn: () => listProductImages(auth, productId),
    enabled,
  });

  const mediaQ = useQuery({
    queryKey: ["tenant", "media-picker", auth.tenantId, "PRODUCT_IMAGE"],
    queryFn: () => listPublicMedia(auth, { page: 1, perPage: 100, mediaKind: "PRODUCT_IMAGE" }),
    enabled,
  });

  useEffect(() => {
    const rows = galleryQ.data?.data ?? [];
    setUrls(rows.map((r) => r.public_url));
    const map = new Map<string, string>();
    for (const r of rows) map.set(r.public_url, r.media_asset_id);
    for (const m of mediaQ.data?.data ?? []) map.set(m.public_url, m.id);
    setUrlToAssetId(map);
    setDirty(false);
  }, [galleryQ.data, mediaQ.data]);

  const cavadiaConfig = useMemo(
    () => ({
      locale: "id",
      customUpload: async (file: File, onProgress?: (pct: number) => void) => {
        const res = await uploadPublicImage(auth, file, "PRODUCT_IMAGE", onProgress, {
          category: "Produk",
        });
        setUrlToAssetId((prev) => new Map(prev).set(res.url, res.id));
        return {
          success: true,
          item: {
            id: res.id,
            url: res.url,
            title: res.title ?? file.name,
            mimeType: res.mimeType ?? file.type,
            sizeBytes: res.sizeBytes ?? file.size,
          },
        };
      },
      api: {
        endpoints: { list: "/media?per_page=100&media_kind=PRODUCT_IMAGE" },
        customFetch: (async <T,>(): Promise<T> =>
          ({
            items: (mediaQ.data?.data ?? []).map((a) => ({
              id: a.id,
              url: a.public_url,
              title: a.title || "Foto Produk",
              mimeType: a.mime_type ?? undefined,
              sizeBytes: a.size_bytes ?? undefined,
              category: a.category ?? undefined,
            })),
          }) as T),
      },
    }),
    [auth, mediaQ.data],
  );

  const saveMut = useMutation({
    mutationFn: () => {
      const items = urls
        .map((url, idx) => {
          const media_asset_id = urlToAssetId.get(url);
          return media_asset_id
            ? { media_asset_id, sort_order: idx, is_primary: idx === 0 }
            : null;
        })
        .filter((x): x is { media_asset_id: string; sort_order: number; is_primary: boolean } =>
          Boolean(x),
        );
      return replaceProductImages(auth, productId, items);
    },
    onSuccess: () => {
      setDirty(false);
      onFeedback({ kind: "success", text: "Galeri multi-foto produk berhasil disimpan." });
      void qc.invalidateQueries({ queryKey: ["tenant", "product-images", auth.tenantId, productId] });
      void qc.invalidateQueries({ queryKey: ["tenant", "products"] });
    },
    onError: (e) =>
      onFeedback({
        kind: "error",
        text: e instanceof Error ? e.message : "Gagal menyimpan galeri produk.",
      }),
  });

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Galeri Multi-Foto Storefront</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Atur hingga 12 foto produk. Foto urutan pertama otomatis menjadi cover utama.
          </p>
        </div>
        <ActionButton
          type="button"
          disabled={!dirty || saveMut.isPending}
          onClick={() => saveMut.mutate()}
          className="min-h-9 text-xs"
        >
          {saveMut.isPending ? "Menyimpan..." : "Simpan Galeri"}
        </ActionButton>
      </div>

      {galleryQ.isLoading ? (
        <SkeletonBlock className="h-36 w-full rounded-xl" />
      ) : galleryQ.isError ? (
        <ErrorState message={galleryQ.error.message} onRetry={() => void galleryQ.refetch()} />
      ) : (
        <CraftMediaProvider config={cavadiaConfig}>
          <CraftMultiImageGallery
            images={urls}
            onChange={(next) => {
              setUrls(next);
              setDirty(true);
            }}
            enablePrimaryBadge
            enableReorder
            enableDirectUrl={false}
            maxImages={12}
            title_id="Urutan Foto Produk"
            subtitle_id="Pilih dari Galeri Media atau unggah foto baru."
          />
        </CraftMediaProvider>
      )}
    </SurfaceCard>
  );
}
