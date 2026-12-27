"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { CraftSingleImageUpload, type CraftMediaUploadResult } from "@craftelist/ui/media";
import {
  ActionButton,
  ErrorState,
  StatusBadge,
  SurfaceCard,
} from "@craftelist/ui/primitives";
import { kioskRequest, type KioskScheduleEntryDto } from "@/lib/hr-api";

const STORAGE_KEY = "craftelist.hr.kiosk.token";

interface PresignResp {
  asset_id: string;
  upload_url: string;
  object_key: string;
}

interface ClockResp {
  attendance_log_id: string;
  action: string;
  shift_work_date: string;
  late_minutes: number;
  recorded_at: string;
}

export function KioskTerminal() {
  const qc = useQueryClient();
  const [token, setToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [hydrated, setHydrated] = useState(false);

  const [selectedEmp, setSelectedEmp] = useState<KioskScheduleEntryDto | null>(null);
  const [action, setAction] = useState<"CLOCK_IN" | "CLOCK_OUT">("CLOCK_IN");
  const [method, setMethod] = useState<"KIOSK_PIN" | "KIOSK_QR">("KIOSK_PIN");
  const [credential, setCredential] = useState("");
  const [selfieAssetId, setSelfieAssetId] = useState<string | null>(null);
  const [selfiePreviewUrl, setSelfiePreviewUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) ?? "";
    setToken(saved);
    setTokenInput(saved);
    setHydrated(true);
  }, []);

  useEffect(() => {
    return () => {
      if (selfiePreviewUrl && selfiePreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(selfiePreviewUrl);
      }
    };
  }, [selfiePreviewUrl]);

  const scheduleQ = useQuery({
    queryKey: ["hr-kiosk", "schedule", token],
    queryFn: () => kioskRequest<KioskScheduleEntryDto[]>("/hr/kiosk/schedule", token, { method: "GET" }),
    enabled: hydrated && Boolean(token),
    retry: false,
    refetchInterval: 60_000,
  });

  function resetSelection() {
    if (selfiePreviewUrl && selfiePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(selfiePreviewUrl);
    }
    setSelectedEmp(null);
    setCredential("");
    setSelfieAssetId(null);
    setSelfiePreviewUrl(null);
  }

  function saveToken(e: FormEvent) {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    window.localStorage.setItem(STORAGE_KEY, cleaned);
    setToken(cleaned);
    setFeedback(null);
  }

  function clearToken() {
    window.localStorage.removeItem(STORAGE_KEY);
    setToken("");
    setTokenInput("");
    resetSelection();
    setFeedback(null);
  }

  async function uploadSelfie(file: File, onProgress?: (p: number) => void): Promise<CraftMediaUploadResult> {
    if (!token) throw new Error("Token perangkat kiosk belum diatur.");
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const mime = file.type || "image/jpeg";
    onProgress?.(20);
    const presign = await kioskRequest<PresignResp>("/hr/kiosk/selfie-upload-url", token, {
      method: "POST",
      body: JSON.stringify({ ext, mime_type: mime }),
    });
    onProgress?.(55);
    const putRes = await fetch(presign.data.upload_url, {
      method: "PUT",
      headers: { "Content-Type": mime },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error(`Unggah foto selfie gagal (HTTP ${putRes.status}).`);
    }
    onProgress?.(100);
    const previewUrl = URL.createObjectURL(file);
    return {
      id: presign.data.asset_id,
      url: previewUrl,
      title: file.name,
      mimeType: mime,
      sizeBytes: file.size,
    };
  }

  const clockMut = useMutation({
    mutationFn: () => {
      if (!selectedEmp || !selfieAssetId) {
        throw new Error("Pilih karyawan dan unggah foto selfie terlebih dahulu.");
      }
      return kioskRequest<ClockResp>("/hr/kiosk/clock", token, {
        method: "POST",
        body: JSON.stringify({
          employee_id: selectedEmp.employee_id,
          action,
          auth_method: method,
          pin_or_qr: credential.trim(),
          selfie_asset_id: selfieAssetId,
        }),
      });
    },
    onSuccess: (res) => {
      const label = res.data.action === "CLOCK_IN" ? "Absen Masuk" : "Absen Keluar";
      const lateText =
        res.data.action === "CLOCK_IN" && res.data.late_minutes > 0
          ? ` (terlambat ${res.data.late_minutes} menit)`
          : "";
      setFeedback({
        kind: "success",
        text: `${label} ${selectedEmp?.full_name ?? ""} tercatat untuk shift ${res.data.shift_work_date}${lateText}.`,
      });
      resetSelection();
      void qc.invalidateQueries({ queryKey: ["hr-kiosk", "schedule", token] });
    },
    onError: (err) => {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Absensi kiosk gagal dicatat.",
      });
    },
  });

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6 text-sm text-[var(--text-muted)]">
        Menyiapkan terminal kiosk...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-6 text-[var(--text)] sm:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Kiosk Absensi Outlet</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Terminal khusus perangkat outlet (nol sesi akun, nol PII, wajib selfie &amp; PIN/QR).
            </p>
          </div>
          {token ? (
            <div className="flex items-center gap-2">
              <ActionButton variant="secondary" onClick={() => void scheduleQ.refetch()}>
                Muat Ulang Jadwal
              </ActionButton>
              <ActionButton variant="ghost" onClick={clearToken}>
                Putuskan Perangkat
              </ActionButton>
            </div>
          ) : null}
        </header>

        {feedback ? (
          <div
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.kind === "error"
                ? "border-[var(--danger)]/40 bg-[var(--danger-bg)] text-[var(--danger-fg)]"
                : "border-[var(--success)]/40 bg-[var(--success-bg)] text-[var(--success-fg)]"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        {!token ? (
          <SurfaceCard className="mx-auto max-w-lg space-y-4">
            <h2 className="text-base font-bold">Pasangkan Perangkat Kiosk</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tempel token perangkat satu-kali yang dibuat dari menu <strong>SDM &amp; Karyawan → Jadwal &amp; Absensi → Perangkat Kiosk Outlet</strong>.
            </p>
            <form onSubmit={saveToken} className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-muted)]">X-Kiosk-Token</span>
                <input
                  type="password"
                  required
                  autoComplete="off"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ksk_..."
                  className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-sm"
                />
              </label>
              <ActionButton type="submit" className="w-full">
                Aktifkan Terminal Kiosk
              </ActionButton>
            </form>
          </SurfaceCard>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Jadwal Hari Ini</h2>
                <span className="text-xs text-[var(--text-muted)]">
                  {(scheduleQ.data?.data ?? []).length} jadwal
                </span>
              </div>

              {scheduleQ.isLoading ? (
                <SurfaceCard className="text-sm text-[var(--text-muted)]">Memuat jadwal kiosk...</SurfaceCard>
              ) : scheduleQ.isError ? (
                <ErrorState
                  message={scheduleQ.error instanceof Error ? scheduleQ.error.message : "Gagal memuat jadwal kiosk."}
                  onRetry={() => void scheduleQ.refetch()}
                />
              ) : (scheduleQ.data?.data ?? []).length === 0 ? (
                <SurfaceCard className="text-sm text-[var(--text-muted)]">
                  Belum ada jadwal shift aktif untuk outlet ini hari ini.
                </SurfaceCard>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(scheduleQ.data?.data ?? []).map((entry) => {
                    const isSelected =
                      selectedEmp?.employee_id === entry.employee_id &&
                      selectedEmp?.work_date === entry.work_date;
                    return (
                      <button
                        key={`${entry.employee_id}-${entry.work_date}`}
                        type="button"
                        onClick={() => {
                          resetSelection();
                          setSelectedEmp(entry);
                          setAction(entry.already_clocked_in && !entry.already_clocked_out ? "CLOCK_OUT" : "CLOCK_IN");
                          setFeedback(null);
                        }}
                        className={`flex flex-col gap-2 rounded-2xl border p-4 text-left transition ${
                          isSelected
                            ? "border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)]"
                            : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[var(--text)]">{entry.full_name}</p>
                            <p className="font-mono text-xs text-[var(--text-muted)]">{entry.employee_code}</p>
                          </div>
                          {entry.crosses_midnight ? <StatusBadge label="Lintas Hari" tone="warning" /> : null}
                        </div>
                        <p className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                          {entry.shift_name} · {entry.start_time}–{entry.end_time}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge
                            label={entry.already_clocked_in ? "Sudah Masuk" : "Belum Masuk"}
                            tone={entry.already_clocked_in ? "success" : "neutral"}
                          />
                          {entry.already_clocked_out ? (
                            <StatusBadge label="Sudah Keluar" tone="info" />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <aside className="lg:sticky lg:top-6 lg:self-start">
              <SurfaceCard className="space-y-4">
                {!selectedEmp ? (
                  <div className="py-8 text-center text-sm text-[var(--text-muted)]">
                    Pilih nama Anda dari daftar jadwal hari ini untuk melakukan absensi.
                  </div>
                ) : (
                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      clockMut.mutate();
                    }}
                    className="space-y-4"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
                      <div>
                        <p className="text-base font-bold">{selectedEmp.full_name}</p>
                        <p className="font-mono text-xs text-[var(--text-muted)]">
                          {selectedEmp.employee_code} · {selectedEmp.shift_name} ({selectedEmp.start_time}–{selectedEmp.end_time})
                        </p>
                      </div>
                      <ActionButton variant="ghost" type="button" onClick={resetSelection}>
                        Batal
                      </ActionButton>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(["CLOCK_IN", "CLOCK_OUT"] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAction(opt)}
                          className={`min-h-11 rounded-xl border text-xs font-bold transition ${
                            action === opt
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                          }`}
                        >
                          {opt === "CLOCK_IN" ? "Absen Masuk" : "Absen Keluar"}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(["KIOSK_PIN", "KIOSK_QR"] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setMethod(opt);
                            setCredential("");
                          }}
                          className={`min-h-10 rounded-xl border text-xs font-semibold transition ${
                            method === opt
                              ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                          }`}
                        >
                          {opt === "KIOSK_PIN" ? "Gunakan PIN" : "Gunakan Token QR"}
                        </button>
                      ))}
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-[var(--text-muted)]">
                        {method === "KIOSK_PIN" ? "PIN Kiosk (4–8 digit)" : "Token QR Karyawan"}
                      </span>
                      <input
                        type="password"
                        required
                        autoComplete="off"
                        inputMode={method === "KIOSK_PIN" ? "numeric" : "text"}
                        value={credential}
                        onChange={(e) => setCredential(e.target.value)}
                        placeholder={method === "KIOSK_PIN" ? "••••" : "qr_..."}
                        className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-base tracking-widest tabular-nums"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[var(--text-muted)]">
                        Foto Selfie Wajib (Aset Privat)
                      </p>
                      <CraftSingleImageUpload
                        visibility="private_assets"
                        valueUrl={selfiePreviewUrl}
                        valueLabel={`Selfie ${selectedEmp.full_name}`}
                        helperText="Ambil foto selfie jelas (JPEG, PNG, atau WebP)."
                        maxFileSizeMB={5}
                        stripExif
                        optimizeWebP
                        enableImageStudio={false}
                        onUpload={uploadSelfie}
                        onUploaded={(res) => {
                          setSelfieAssetId(res.id);
                          setSelfiePreviewUrl(res.url);
                        }}
                        onRemove={() => {
                          if (selfiePreviewUrl && selfiePreviewUrl.startsWith("blob:")) {
                            URL.revokeObjectURL(selfiePreviewUrl);
                          }
                          setSelfieAssetId(null);
                          setSelfiePreviewUrl(null);
                        }}
                      />
                    </div>

                    <ActionButton
                      type="submit"
                      className="min-h-12 w-full text-sm"
                      disabled={clockMut.isPending || !credential.trim() || !selfieAssetId}
                    >
                      {clockMut.isPending ? "Memverifikasi..." : action === "CLOCK_IN" ? "Catat Absen Masuk" : "Catat Absen Keluar"}
                    </ActionButton>
                  </form>
                )}
              </SurfaceCard>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
