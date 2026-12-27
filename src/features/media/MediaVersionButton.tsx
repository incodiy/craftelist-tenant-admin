"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { prepareUploadImage } from "@craftelist/ui/media";
import { History } from "@craftelist/ui/primitives";
import type { TenantAuthOptions } from "@/lib/api-client";
import { uploadPublicImage, type PublicMediaAssetDto } from "@/lib/media-api";
import {
  createMediaVersion,
  listMediaVersions,
  rollbackMediaVersion,
} from "@/lib/media-gallery-api";

const CraftAssetVersionModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftAssetVersionModal),
  { ssr: false },
);

export function MediaVersionButton({
  auth,
  asset,
  onFeedback,
}: {
  auth: TenantAuthOptions;
  asset: PublicMediaAssetDto;
  onFeedback: (msg: { kind: "success" | "error"; text: string }) => void;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const versQ = useQuery({
    queryKey: ["tenant", "media-versions", auth.tenantId, asset.id],
    queryFn: () => listMediaVersions(auth, asset.id),
    enabled: open && Boolean(auth.token && auth.tenantId),
  });

  const mappedVersions = (versQ.data?.data ?? []).map((v) => ({
    id: v.id,
    version: v.version_no,
    url: v.public_url,
    sizeBytes: v.size_bytes ?? undefined,
    createdAt: v.created_at,
    changelog: v.changelog ?? undefined,
  }));

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["tenant", "media-versions", auth.tenantId, asset.id] });
    void qc.invalidateQueries({ queryKey: ["tenant", "media-library"] });
    void qc.invalidateQueries({ queryKey: ["tenant", "media-picker"] });
  };

  return (
    <>
      <button
        type="button"
        aria-label="Riwayat versi aset"
        title="Riwayat versi & rollback"
        onClick={() => setOpen(true)}
        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
      >
        <History className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open ? (
        <CraftAssetVersionModal
          open={open}
          onOpenChange={setOpen}
          locale="id"
          item={{
            id: asset.id,
            url: asset.public_url,
            title: asset.title || "Media",
            mimeType: asset.mime_type ?? undefined,
            sizeBytes: asset.size_bytes ?? undefined,
          }}
          versions={mappedVersions}
          onUploadNewVersion={async (file) => {
            try {
              const prepared = await prepareUploadImage(file, {
                stripExif: true,
                optimizeWebP: asset.media_kind !== "STATIC_QRIS",
              });
              const uploaded = await uploadPublicImage(auth, prepared, asset.media_kind, undefined, {
                title: asset.title ?? file.name,
                category: asset.category ?? undefined,
              });
              await createMediaVersion(auth, asset.id, {
                source_asset_id: uploaded.id,
                changelog: `Unggah versi baru (${prepared.name})`,
              });
              onFeedback({ kind: "success", text: "Versi baru aset berhasil disimpan." });
              invalidate();
            } catch (e) {
              onFeedback({
                kind: "error",
                text: e instanceof Error ? e.message : "Gagal mengunggah versi baru.",
              });
            }
          }}
          onRollbackVersion={async (ver) => {
            try {
              await rollbackMediaVersion(auth, asset.id, ver.id);
              onFeedback({
                kind: "success",
                text: `Aset berhasil dipulihkan ke versi v${ver.version}.`,
              });
              invalidate();
              setOpen(false);
            } catch (e) {
              onFeedback({
                kind: "error",
                text: e instanceof Error ? e.message : "Gagal memulihkan versi aset.",
              });
            }
          }}
        />
      ) : null}
    </>
  );
}
