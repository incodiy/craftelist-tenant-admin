import { tenantRequest, type TenantAuthOptions } from "./api-client";

export type NotificationChannel = "FCM_PUSH" | "EMAIL" | "WHATSAPP";
export type NotificationStatus = "QUEUED" | "SENT" | "FAILED";
export type OrderNotificationEventType =
  | "DIGITAL_RECEIPT"
  | "PO_CONFIRMED"
  | "PO_IN_PRODUCTION"
  | "PO_READY"
  | "PO_BALANCE_REMINDER";

export interface NotificationLogRecord {
  id: string;
  order_id: string | null;
  channel: NotificationChannel;
  event_type: string;
  dedup_key: string | null;
  recipient_masked: string;
  status: NotificationStatus;
  error_summary: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface SendOrderNotificationPayload {
  channel: "EMAIL" | "WHATSAPP";
  event_type: OrderNotificationEventType;
  recipient?: string;
  force_resend?: boolean;
}

export interface OrderNotificationResult {
  log_id: string;
  channel: string;
  event_type: string;
  status: NotificationStatus;
  recipient_masked: string;
  message_preview: string;
  whatsapp_share_url: string | null;
}

export function listNotificationLogs(
  auth: TenantAuthOptions,
  params?: { orderId?: string; channel?: string; status?: string; eventType?: string; perPage?: number },
) {
  const qs = new URLSearchParams({ per_page: String(params?.perPage ?? 30) });
  if (params?.orderId) qs.set("order_id", params.orderId);
  if (params?.channel) qs.set("channel", params.channel);
  if (params?.status) qs.set("status", params.status);
  if (params?.eventType) qs.set("event_type", params.eventType);
  return tenantRequest<NotificationLogRecord[]>(
    `/notifications/logs?${qs.toString()}`,
    { method: "GET" },
    auth,
  );
}

export function sendOrderNotification(
  auth: TenantAuthOptions,
  orderId: string,
  payload: SendOrderNotificationPayload,
) {
  return tenantRequest<OrderNotificationResult>(
    `/orders/${encodeURIComponent(orderId)}/notifications/send`,
    { method: "POST", body: JSON.stringify(payload) },
    auth,
  );
}

export function pickRecommendedPoEvent(status: string): OrderNotificationEventType {
  if (status === "CONFIRMED") return "PO_CONFIRMED";
  if (status === "IN_PRODUCTION") return "PO_IN_PRODUCTION";
  if (status === "READY") return "PO_READY";
  return "DIGITAL_RECEIPT";
}
