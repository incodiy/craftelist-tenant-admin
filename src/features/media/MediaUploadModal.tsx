"use client";

import { useMemo, useState, type DragEvent, type FormEvent } from "react";
import {
  CraftFileUploadZone,
  CraftMediaProvider,
  CraftSingleImageUpload,
} from "@craftelist/ui/media";
import {
  ActionButton,
  CraftSelect,
  DetailDrawer,
  FolderOpen,
  Globe,
  Upload,
} from "@craftelist/ui/primitives";
import {
  ALLOWED_MEDIA_MIMES_BY_KIND,
  PUBLIC_MEDIA_KIND_LABELS,
  inferPublicMediaKind,
  ingestRemoteMedia,
  uploadPublicImage,
  uploadPublicMediaFile,
  type PublicMediaKind,
} from "@/lib/media-api";
import type { TenantAuthOptions } from "@/lib/api-client";

interface MediaUploadModalProps {
  open: boolean;
  auth: TenantAuthOptions;
  onClose: () => void;
  onUploaded: (message: string, kind?: "success" | "error") => void;
}

const KIND_OPTIONS: Array<{ value: PublicMediaKind; label: string }> = (
  Object.keys(PUBLIC_MEDIA_KIND_LABELS) as PublicMediaKind[]
).map((value) => ({ value, label: PUBLIC_MEDIA_KIND_LABELS[value] }));

async function collectEntriesFiles(items: DataTransferItemList): Promise<File[]> {
  const out: File[] = [];
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File | null>((res) =>
        (entry as FileSystemFileEntry).file((f) => res(f), () => res(null)),
      );
      if (file) out.push(file);
      return;
    }
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      let batch: FileSystemEntry[] = [];
      do {
        batch = await new Promise<FileSystemEntry[]>((res) =>
          reader.readEntries((entries) => res(entries), () => res([])),
        );
        for (const child of batch) await walk(child);
      } while (batch.length > 0);
    }
  };

  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    const entry = it.webkitGetAsEntry?.();
    if (entry) await walk(entry);
    else {
      const f = it.getAsFile();
      if (f) out.push(f);
    }
  }
  return out;
}

export function MediaUploadModal({ open, auth, onClose, onUploaded }: MediaUploadModalProps) {
  const [tab, setTab] = useState<"upload" | "url">("upload");
  const [uploadKind, setUploadKind] = useState<PublicMediaKind>("PRODUCT_IMAGE");
  const [category, setCategory] = useState("");
  const [remoteUrl, setRemoteUrl] = useState("");
  const [remoteTitle, setRemoteTitle] = useState("");
  const [remoteKind, setRemoteKind] = useState<PublicMediaKind | "">("");
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const isRasterKind =
    uploadKind === "PRODUCT_IMAGE" || uploadKind === "TENANT_LOGO" || uploadKind === "STATIC_QRIS";

  const extraUploadConfig = useMemo(
    () => ({
      locale: "id",
      maxFileSizeMB: 5,
      allowedMimeTypes: [...ALLOWED_MEDIA_MIMES_BY_KIND[uploadKind]],
      autoConvertToWebP: false,
      customLocales: {
        id: {
          dropzoneTitle: `Seret file ${PUBLIC_MEDIA_KIND_LABELS[uploadKind]} atau klik untuk memilih`,
          dropzoneSubtitle: `Format: ${ALLOWED_MEDIA_MIMES_BY_KIND[uploadKind].join(", ")}.`,
          browseFiles: "Pilih File",
          uploading: "Mengunggah media...",
          uploadSuccess: "Media berhasil diunggah.",
          uploadFailed: "Gagal mengunggah media. Silakan coba lagi.",
        },
      },
      customUpload: async (file: File, onProgress?: (p: number) => void) => {
        const res = await uploadPublicMediaFile(auth, file, uploadKind, onProgress, {
          title: file.name,
          category: category.trim() || undefined,
        });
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
    }),
    [auth, category, uploadKind],
  );

  const processBatchFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    setStatusMsg(null);
    let ok = 0;
    let fail = 0;
    let lastErr = "";
    for (const file of files) {
      try {
        const targetKind =
          uploadKind === "PRODUCT_IMAGE" ? inferPublicMediaKind(file.type, file.name) : uploadKind;
        await uploadPublicMediaFile(auth, file, targetKind, undefined, {
          title: file.name,
          category: category.trim() || undefined,
        });
        ok += 1;
      } catch (e) {
        fail += 1;
        lastErr = e instanceof Error ? e.message : "Upload gagal.";
      }
    }
    setBusy(false);
    if (ok > 0) {
      onUploaded(
        fail > 0
          ? `${ok} file diunggah, ${fail} gagal (${lastErr}).`
          : `${ok} file media berhasil diunggah ke Galeri.`,
        fail > 0 ? "error" : "success",
      );
      if (fail === 0) {
        setCategory("");
        onClose();
      } else {
        setStatusMsg({ kind: "error", text: `${ok} berhasil, ${fail} gagal: ${lastErr}` });
      }
    } else {
      setStatusMsg({ kind: "error", text: lastErr || "Tidak ada file valid yang berhasil diunggah." });
    }
  };

  const handleFolderDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (busy) return;
    const files = e.dataTransfer.items
      ? await collectEntriesFiles(e.dataTransfer.items)
      : Array.from(e.dataTransfer.files);
    await processBatchFiles(files);
  };

  const handleRemoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!remoteUrl.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await ingestRemoteMedia(auth, {
        url: remoteUrl.trim(),
        media_kind: remoteKind || undefined,
        title: remoteTitle.trim() || undefined,
        category: category.trim() || undefined,
      });
      const dupNote = res.data.duplicate_existing_id
        ? " (Catatan: file identik SHA-256 sudah pernah diunggah sebelumnya.)"
        : "";
      setRemoteUrl("");
      setRemoteTitle("");
      setCategory("");
      onUploaded(`Media remote berhasil diverifikasi & disimpan.${dupNote}`, "success");
      onClose();
    } catch (err) {
      setStatusMsg({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal mengimpor media dari URL.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DetailDrawer
      open={open}
      onClose={onClose}
      variant="modal"
      maxWidthClass="max-w-xl"
      title="Unggah Media Publik Baru"
      subtitle="Mendukung drag folder, tempel clipboard (Ctrl+V), & impor URL aman (SSRF Guard)."
    >
      <div className="space-y-4">
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1">
          <button
            type="button"
            onClick={() => {
              setTab("upload");
              setStatusMsg(null);
            }}
            className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              tab === "upload" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "text-[var(--text-muted)]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload &amp; Folder
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("url");
              setStatusMsg(null);
            }}
            className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              tab === "url" ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "text-[var(--text-muted)]"
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            Impor dari URL
          </button>
        </div>

        <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
          <span>Kategori (opsional)</span>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="mis. Roti, Cake, Promo, Brand Kit"
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          />
        </label>

        {tab === "upload" ? (
          <div className="space-y-3">
            <CraftSelect
              id="upload-media-kind"
              label="Jenis Media"
              value={uploadKind}
              onChange={(v) => setUploadKind(v as PublicMediaKind)}
              options={KIND_OPTIONS}
            />
            {isRasterKind ? (
              <CraftSingleImageUpload
                visibility="public_media_assets"
                optimizeWebP={uploadKind !== "STATIC_QRIS"}
                onUpload={(file, onProgress) =>
                  uploadPublicImage(auth, file, uploadKind, onProgress, {
                    category: category.trim() || undefined,
                  })
                }
                onUploaded={() => {
                  setCategory("");
                  onUploaded("Media berhasil diunggah ke Galeri.", "success");
                  onClose();
                }}
              />
            ) : (
              <CraftMediaProvider config={extraUploadConfig}>
                <CraftFileUploadZone
                  multiple
                  maxFileSizeMB={5}
                  allowedMimeTypes={[...ALLOWED_MEDIA_MIMES_BY_KIND[uploadKind]]}
                  onSuccess={() => {
                    onUploaded(`File ${PUBLIC_MEDIA_KIND_LABELS[uploadKind]} berhasil diunggah.`, "success");
                    onClose();
                  }}
                  onError={(err) => setStatusMsg({ kind: "error", text: err })}
                />
              </CraftMediaProvider>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => void handleFolderDrop(e)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border border-dashed p-4 text-center transition ${
                dragOver
                  ? "border-[var(--primary)] bg-[var(--primary)]/10"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <FolderOpen className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
              <p className="text-xs font-semibold text-[var(--text)]">
                {busy ? "Memproses batch file..." : "Seret & lepas Folder atau multi-file di sini"}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Mendukung unggah massal gambar, SVG (disanitasi), video MP4/WebM, audio, &amp; PDF/DOCX (maks. 5 MB/file).
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleRemoteSubmit(e)} className="space-y-3">
            <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
              <span>URL Media Publik (HTTPS/HTTP port 80/443)</span>
              <input
                type="url"
                required
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                placeholder="https://cdn.example.com/produk.webp"
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-xs font-semibold text-[var(--text)]">
                <span>Judul (opsional)</span>
                <input
                  value={remoteTitle}
                  onChange={(e) => setRemoteTitle(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                />
              </label>
              <CraftSelect
                id="ingest-media-kind"
                label="Jenis Media (opsional)"
                value={remoteKind}
                onChange={(v) => setRemoteKind(v as PublicMediaKind | "")}
                options={[{ value: "", label: "Deteksi Otomatis" }, ...KIND_OPTIONS]}
              />
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Server memvalidasi DNS publik (anti-SSRF), batas 5 MB, timeout 10 detik, magic bytes MIME, sanitasi SVG anti-XSS, lalu menyalin ke MinIO internal.
            </p>
            <div className="flex justify-end gap-2">
              <ActionButton type="button" variant="secondary" onClick={onClose}>
                Batal
              </ActionButton>
              <ActionButton type="submit" disabled={busy || !remoteUrl.trim()}>
                {busy ? "Mengunduh & Verifikasi..." : "Ambil & Simpan Media"}
              </ActionButton>
            </div>
          </form>
        )}

        {statusMsg ? (
          <p
            role={statusMsg.kind === "error" ? "alert" : "status"}
            className={`rounded-xl border px-3 py-2 text-xs font-medium ${
              statusMsg.kind === "error"
                ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/60 text-[var(--danger-fg)]"
                : "border-[var(--success)]/40 bg-[var(--success-bg)]/60 text-[var(--success-fg)]"
            }`}
          >
            {statusMsg.text}
          </p>
        ) : null}
      </div>
    </DetailDrawer>
  );
}
