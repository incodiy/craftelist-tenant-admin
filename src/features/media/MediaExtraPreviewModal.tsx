"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { CraftAudioPlayerCard } from "@craftelist/ui/media";
import {
  ActionButton,
  DetailDrawer,
  Download,
  ErrorState,
  SkeletonBlock,
} from "@craftelist/ui/primitives";
import { uploadPublicImage, type PublicMediaAssetDto } from "@/lib/media-api";
import type { TenantAuthOptions } from "@/lib/api-client";

const CraftPdfViewerModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftPdfViewerModal),
  { ssr: false },
);

const CraftVideoPosterModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftVideoPosterModal),
  { ssr: false },
);

interface MediaExtraPreviewModalProps {
  asset: PublicMediaAssetDto | null;
  auth: TenantAuthOptions;
  onClose: () => void;
  onFeedback: (msg: { kind: "success" | "error"; text: string }) => void;
  onPosterCreated: () => void;
}

export function MediaExtraPreviewModal({
  asset,
  auth,
  onClose,
  onFeedback,
  onPosterCreated,
}: MediaExtraPreviewModalProps) {
  const [svgRaw, setSvgRaw] = useState<string | null>(null);
  const [svgColor, setSvgColor] = useState("#d97745");
  const [svgPreviewUrl, setSvgPreviewUrl] = useState<string | null>(null);
  const [docxLines, setDocxLines] = useState<Array<{ tag: string; text: string }> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDocx =
    asset?.media_kind === "BRAND_DOCUMENT" &&
    (asset.mime_type?.includes("wordprocessingml") || asset.public_url.toLowerCase().endsWith(".docx"));
  const isPdf =
    asset?.media_kind === "BRAND_DOCUMENT" && !isDocx;
  const isSvg = asset?.media_kind === "VECTOR_SVG";
  const isVideo = asset?.media_kind === "BRAND_VIDEO";
  const isAudio = asset?.media_kind === "BRAND_AUDIO";

  useEffect(() => {
    if (!asset || (!isSvg && !isDocx)) {
      setSvgRaw(null);
      setDocxLines(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    const run = async () => {
      try {
        const resp = await fetch(asset.public_url);
        if (!resp.ok) throw new Error(`Gagal memuat file (HTTP ${resp.status}).`);
        if (isSvg) {
          const { sanitizeSvg } = await import("@craftelist/ui/media");
          const clean = sanitizeSvg(await resp.text());
          if (!cancelled) setSvgRaw(clean);
        } else if (isDocx) {
          const { parseDocxContent } = await import("@craftelist/ui/media");
          const buf = await resp.arrayBuffer();
          const parsed = await parseDocxContent(buf);
          const lines = (parsed.elements ?? [])
            .map((el) => ({ tag: el.type ?? "p", text: el.text ?? "" }))
            .filter((el) => el.text.trim().length > 0);
          if (!cancelled) setDocxLines(lines);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Gagal memproses pratinjau media.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [asset, isDocx, isSvg]);

  useEffect(() => {
    if (!svgRaw) {
      setSvgPreviewUrl(null);
      return;
    }
    let active = true;
    let url: string | null = null;
    void (async () => {
      const { sanitizeSvg } = await import("@craftelist/ui/media");
      const safe = sanitizeSvg(svgRaw);
      const blob = new Blob([safe], { type: "image/svg+xml" });
      url = URL.createObjectURL(blob);
      if (active) setSvgPreviewUrl(url);
    })();
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [svgRaw]);

  if (!asset) return null;

  if (isPdf) {
    return (
      <CraftPdfViewerModal
        open
        fileUrl={asset.public_url}
        fileName={asset.title || "Dokumen PDF"}
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
      />
    );
  }

  if (isVideo) {
    return (
      <CraftVideoPosterModal
        open
        videoUrl={asset.public_url}
        videoTitle={asset.title || "Video Brand"}
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
        onSelectPoster={async (blob) => {
          try {
            const safeName = `${(asset.title || "video").replace(/[^a-z0-9]+/gi, "-")}-poster.jpg`;
            const file = new File([blob], safeName, { type: blob.type || "image/jpeg" });
            await uploadPublicImage(auth, file, "PRODUCT_IMAGE", undefined, {
              title: `Poster: ${asset.title || "Video"}`,
              category: asset.category ?? undefined,
            });
            onFeedback({ kind: "success", text: "Frame poster video berhasil disimpan sebagai gambar produk." });
            onPosterCreated();
            onClose();
          } catch (e) {
            onFeedback({
              kind: "error",
              text: e instanceof Error ? e.message : "Gagal menyimpan poster video.",
            });
          }
        }}
      />
    );
  }

  const handleRecolorSvg = async () => {
    if (!svgRaw) return;
    const { recolorSvg } = await import("@craftelist/ui/media");
    setSvgRaw(recolorSvg(svgRaw, svgColor));
  };

  const handleDownloadSvg = () => {
    if (!svgRaw) return;
    const blob = new Blob([svgRaw], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(asset.title || "vector").replace(/[^a-z0-9.-]+/gi, "-")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DetailDrawer
      open
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-lg"
      title={asset.title || "Pratinjau Media"}
      subtitle={isAudio ? "Pemutar Audio" : isSvg ? "Pratinjau & Recolor SVG Aman" : "Pratinjau Dokumen DOCX"}
    >
      {isAudio ? (
        <CraftAudioPlayerCard audioUrl={asset.public_url} title={asset.title || "Audio Brand"} />
      ) : loading ? (
        <SkeletonBlock className="h-44 w-full rounded-xl" />
      ) : error ? (
        <ErrorState message={error} onRetry={onClose} />
      ) : isSvg ? (
        <div className="space-y-4">
          <div className="flex min-h-48 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6">
            {svgPreviewUrl ? (
              <img src={svgPreviewUrl} alt={asset.alt_text || asset.title || "SVG"} className="max-h-44 max-w-full object-contain" />
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
              <span>Warna Baru:</span>
              <input
                type="color"
                value={svgColor}
                onChange={(e) => setSvgColor(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border border-[var(--border)] bg-transparent"
              />
            </label>
            <div className="flex items-center gap-2">
              <ActionButton type="button" variant="secondary" onClick={() => void handleRecolorSvg()} className="min-h-9 text-xs">
                Terapkan Warna
              </ActionButton>
              <ActionButton type="button" onClick={handleDownloadSvg} className="min-h-9 gap-1.5 text-xs">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh SVG
              </ActionButton>
            </div>
          </div>
        </div>
      ) : (
        <div className="max-h-96 space-y-2 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-4 text-sm text-[var(--text)]">
          {(docxLines ?? []).length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Dokumen tidak mengandung teks yang dapat diekstrak.</p>
          ) : (
            (docxLines ?? []).map((line, i) =>
              line.tag.startsWith("h") ? (
                <h4 key={i} className="font-bold text-[var(--text)]">{line.text}</h4>
              ) : (
                <p key={i} className="leading-relaxed text-[var(--text-muted)]">{line.text}</p>
              ),
            )
          )}
        </div>
      )}
    </DetailDrawer>
  );
}
