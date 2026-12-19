export const GATEWAY_PROVIDERS = ["XENDIT", "MIDTRANS"] as const;

export function isQuotaExceeded(used: number, max: number): boolean {
  return max > 0 && used >= max;
}
