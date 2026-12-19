export function readApiBaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!value || value.trim().length === 0) {
    throw new Error("Missing required env var: NEXT_PUBLIC_API_BASE_URL");
  }
  return value.trim().replace(/\/+$/, "");
}
