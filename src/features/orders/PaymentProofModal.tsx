"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActionButton,
  DetailDrawer,
  ErrorState,
  FileText,
  Package,
  SkeletonBlock,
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
  const [imgFailed, setImgFailed] = useState(false);

  const proofQuery = useQuery({
    queryKey: ["private-asset-signed-url", tenantId, assetId],
    queryFn: () => getPrivateAssetSignedUrl({ token, tenantId }, assetId),
    enabled: Boolean(token && tenantId && assetId),
    staleTime: 60_000,
  });

  const signedUrl = proofQuery.data?.data?.signed_url;
  const expiresIn = proofQuery.data?.data?.expires_in_seconds;
  const isPdf = Boolean(signedUrl && isPdfSignedUrl(signedUrl));

  useEffect(() => {
    setImgFailed(false);
  }, [signedUrl]);

  return (
    <>
      <DetailDrawer
        open
        onClose={onClose}
        variant="modal"
        maxWidthClass="max-w-lg"
        title="Bukti Pembayaran"
        subtitle={orderNo}
        badge={
          expiresIn ? (
            <span className="rounded-full bg-[var(--info-bg)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--info-fg)]">
              Signed URL · {Math.round(expiresIn / 60)} mnt
            </span>
          ) : null
        }
        footer={
          <ActionButton type="button" variant="secondary" onClick={onClose}>
            Tutup
          </ActionButton>
        }
      >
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
          <div className="space-y-2.5">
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
            ) : imgFailed ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center text-xs text-[var(--text-muted)]">
                <Package className="h-8 w-8 opacity-60" aria-hidden="true" />
                <p className="font-semibold text-[var(--text)]">Pratinjau gambar gagal dimuat</p>
                <p>Tautan mungkin kedaluwarsa atau penyimpanan sedang gangguan.</p>
                <ActionButton type="button" variant="secondary" onClick={() => void proofQuery.refetch()}>
                  Muat Ulang Tautan
                </ActionButton>
              </div>
            ) : (
              <div className="flex max-h-96 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-2">
                <img
                  src={signedUrl}
                  alt={`Bukti transfer ${orderNo}`}
                  onError={() => setImgFailed(true)}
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
      </DetailDrawer>

      {isPdf && signedUrl ? (
        <CraftPdfViewerModal
          open={pdfOpen}
          fileUrl={signedUrl}
          fileName={`bukti-bayar-${orderNo}.pdf`}
          onOpenChange={setPdfOpen}
        />
      ) : null}
    </>
  );
}
