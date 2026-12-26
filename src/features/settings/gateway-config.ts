/**
 * Shared pure helpers for BYO Payment Gateway settings (PRD-F-12, ADR-016).
 *
 * Architectural note (ADR-019 Jalur A):
 * `@incodiy/cavagate` exports a generic `CraftGatewayConfigForm`, but Craftelist's
 * BYO credential vault requires one-time `webhook_url_once` display, PG16 `kyc_status`
 * badges, per-provider AES-256-GCM rotation, and `OWNER`-only toggle/disconnect actions.
 * We keep this panel on `@craftelist/ui/primitives` without modifying upstream `@incodiy/*`.
 */

export type GatewayProvider = "XENDIT" | "MIDTRANS";
export type GatewayTone = "success" | "info" | "warning" | "danger" | "neutral";

export const PROVIDER_OPTIONS: Array<{
  value: GatewayProvider;
  label: string;
  description: string;
}> = [
  { value: "XENDIT", label: "Xendit", description: "QRIS Dinamis, Virtual Account, dan E-Wallet" },
  { value: "MIDTRANS", label: "Midtrans", description: "Pembayaran Snap dan Core API" },
];

export const KYC_STATUS_META: Record<string, { label: string; tone: GatewayTone }> = {
  NOT_STARTED: { label: "Belum Dimulai", tone: "neutral" },
  PENDING: { label: "Menunggu Verifikasi", tone: "warning" },
  VERIFIED: { label: "Terverifikasi", tone: "success" },
  REJECTED: { label: "Ditolak", tone: "danger" },
};

export function getProviderLabel(provider: string): string {
  if (provider === "XENDIT") return "Xendit";
  if (provider === "MIDTRANS") return "Midtrans";
  return provider;
}

export function getKycStatusMeta(status: string | null | undefined): {
  label: string;
  tone: GatewayTone;
} {
  if (!status) return { label: "Belum Dimulai", tone: "neutral" };
  return KYC_STATUS_META[status] ?? { label: status.replace(/_/g, " "), tone: "neutral" };
}

export function validateGatewayForm(input: {
  provider: string;
  apiKey: string;
  webhookSecret: string;
}): string | null {
  if (input.provider !== "XENDIT" && input.provider !== "MIDTRANS") {
    return "Pilih provider Xendit atau Midtrans.";
  }
  const ak = input.apiKey.trim();
  const ws = input.webhookSecret.trim();
  if (ak.length < 4 || ak.length > 512) {
    return "Secret / Server API Key wajib 4–512 karakter.";
  }
  if (ws.length < 4 || ws.length > 512) {
    return "Webhook Verification Secret wajib 4–512 karakter.";
  }
  return null;
}

export function buildFullWebhookUrl(apiBaseUrl: string | undefined, relativePath: string): string {
  const cleanPath = relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
  const rawBase = (apiBaseUrl ?? "").trim().replace(/\/+$/, "");
  if (!rawBase) return cleanPath;
  const origin = rawBase.replace(/\/api\/v1$/i, "");
  return `${origin}${cleanPath}`;
}

export function formatGatewayTimestamp(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
