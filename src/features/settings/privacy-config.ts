export type PrivacyTone = "success" | "info" | "warning" | "danger" | "neutral";

export const REQUEST_TYPE_LABELS: Record<string, string> = {
  EXPORT: "Ekspor Data Pribadi",
  DELETION: "Hapus / Anonimisasi Akun",
};

export const REQUEST_STATUS_META: Record<string, { label: string; tone: PrivacyTone }> = {
  PENDING: { label: "Menunggu", tone: "warning" },
  PROCESSING: { label: "Diproses", tone: "info" },
  COMPLETED: { label: "Selesai", tone: "success" },
  REJECTED: { label: "Dibatalkan", tone: "neutral" },
};

export const SOURCE_CHANNEL_LABELS: Record<string, string> = {
  WEB: "Portal Web",
  MOBILE_APP: "Aplikasi Mobile",
  API: "Integrasi API",
};

export const CONTROLLER_SCOPE_LABELS: Record<string, string> = {
  PLATFORM: "Platform Craftelist (Data Controller)",
  TENANT: "Usaha / Bakery (Data Controller)",
};

export function getRequestTypeLabel(type: string | null | undefined): string {
  if (!type) return "-";
  return REQUEST_TYPE_LABELS[type] ?? type.replace(/_/g, " ");
}

export function getRequestStatusMeta(status: string | null | undefined): {
  label: string;
  tone: PrivacyTone;
} {
  if (!status) return { label: "-", tone: "neutral" };
  return REQUEST_STATUS_META[status] ?? { label: status.replace(/_/g, " "), tone: "neutral" };
}

export function getSourceChannelLabel(channel: string | null | undefined): string {
  if (!channel) return "-";
  return SOURCE_CHANNEL_LABELS[channel] ?? channel.replace(/_/g, " ");
}

export function getControllerScopeLabel(scope: string | null | undefined): string {
  if (!scope) return "-";
  return CONTROLLER_SCOPE_LABELS[scope] ?? scope.replace(/_/g, " ");
}

export function canCancelPrivacyRequest(status: string | null | undefined): boolean {
  return status === "PENDING";
}

export function canDownloadPrivacyExport(
  requestType: string | null | undefined,
  status: string | null | undefined,
): boolean {
  return requestType === "EXPORT" && status !== "REJECTED";
}

export function formatShortTicketId(id: string): string {
  return id.length > 13 ? `${id.slice(0, 8)}...${id.slice(-4)}` : id;
}

export function formatPrivacyDateTime(iso: string | null | undefined): string {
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
