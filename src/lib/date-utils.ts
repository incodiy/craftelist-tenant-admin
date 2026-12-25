/**
 * Shared timezone-safe date helpers defaulting to Asia/Jakarta (WIB) so client forms
 * and reports never drift to "yesterday" during 00:00-06:59 WIB.
 */

const DEFAULT_TZ = "Asia/Jakarta";
const MONTHS_SHORT_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

export function getLocalTodayIso(timeZone = DEFAULT_TZ, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
}

export function getLocalMonthStartIso(timeZone = DEFAULT_TZ, now = new Date()): string {
  const today = getLocalTodayIso(timeZone, now);
  return `${today.slice(0, 7)}-01`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms) || !Number.isFinite(days)) return "";
  return new Date(ms + Math.round(days) * 86_400_000).toISOString().slice(0, 10);
}

export function formatIndoDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return iso;
  const monthIdx = Number(m[2]) - 1;
  const mon = MONTHS_SHORT_ID[monthIdx] ?? m[2];
  return `${m[3]} ${mon} ${m[1]}`;
}
