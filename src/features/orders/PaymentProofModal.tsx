"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActionButton,
  ErrorState,
  FileText,
  SkeletonBlock,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { getPrivateAssetSignedUrl } from "@/lib/f5-api";
import { useTenantContextStore } from "@/stores/tenant-context";

const CraftPdfViewerModal = dynamic(
  () => import("@craftelist/ui/media").then((m) => m.CraftPdfViewerModal),
  { ssr: false },
);

function isPdfSignedUrl(url: string): boolean {
  return /\.pdf(\?|$)/i.test(url);
}

export function PaymentProofModal({
  assetId,
  orderNo,
  onClose,
}: {
  assetId: string;
  orderNo: string;
  onClose: () => void;
}) {
  const token = useTenantContextStore((s) => s.accessToken);
  const tenantId = useTenantContextStore((s) => s.activeTenantId);
  const [pdfOpen, setPdfOpen] = useState(false);

  const proofQuery = useQuery({
    queryKey: ["private-asset-signed-url", tenantId, assetId],
    queryFn: () => getPrivateAssetSignedUrl({ token, tenantId }, assetId),
    enabled: Boolean(token && tenantId && assetId),
    staleTime: 60_000,
  });

  const signedUrl = proofQuery.data?.data?.signed_url;
  const expiresIn = proofQuery.data?.data?.expires_in_seconds;
  const isPdf = Boolean(signedUrl && isPdfSignedUrl(signedUrl));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      <SurfaceCard className="w-full max-w-lg space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Bukti Pembayaran</h2>
            <p className="font-mono text-xs text-[var(--text-muted)]">{orderNo}</p>
          </div>
          {expiresIn ? (
            <span className="rounded-full bg-[var(--info-bg)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--info-fg)]">
              Signed URL · {Math.round(expiresIn / 60)} mnt
            </span>
          ) : null}
        </div>

        {proofQuery.isLoading ? (
          <SkeletonBlock className="h-64 w-full rounded-xl" />
        ) : proofQuery.isError ? (
          <ErrorState
            message={
              proofQuery.error instanceof Error
                ? proofQuery.error.message
                : "Gagal memuat tautan bukti pembayaran."
            }
            onRetry={() => void proofQuery.refetch()}
          />
        ) : signedUrl ? (
          <div className="space-y-2">
            {isPdf ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center">
                <FileText className="h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">Dokumen Bukti Bayar (PDF)</p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Klik tombol di bawah untuk membaca PDF langsung di pembaca in-modal.
                  </p>
                </div>
                <ActionButton type="button" onClick={() => setPdfOpen(true)}>
                  Buka Pembaca PDF
                </ActionButton>
              </div>
            ) : (
              <div className="flex max-h-96 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-2">
                <img
                  src={signedUrl}
                  alt={`Bukti transfer ${orderNo}`}
                  className="max-h-80 w-auto rounded-lg object-contain"
                />
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Tautan privat bersifat sementara dan terikat tenant.</span>
              <a
                href={signedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--primary)] hover:underline"
              >
                Buka tab baru →
              </a>
            </div>
          </div>
        ) : null}

        <div className="flex justify-end">
          <ActionButton type="button" onClick={onClose}>
            Tutup
          </ActionButton>
        </div>
      </SurfaceCard>

      {isPdf && signedUrl ? (
        <CraftPdfViewerModal
          open={pdfOpen}
          fileUrl={signedUrl}
          fileName={`bukti-bayar-${orderNo}.pdf`}
          onOpenChange={setPdfOpen}
        />
      ) : null}
    </div>
  );
}
