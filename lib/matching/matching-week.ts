const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function formatBeijingDateFromUtcMs(utcMs: number) {
  const beijingDate = new Date(utcMs + BEIJING_OFFSET_MS);
  return `${beijingDate.getUTCFullYear()}-${pad(beijingDate.getUTCMonth() + 1)}-${pad(beijingDate.getUTCDate())}`;
}

export function getCurrentMatchingWeek(now = new Date()) {
  const beijingNow = new Date(now.getTime() + BEIJING_OFFSET_MS);
  const beijingDayOfWeek = beijingNow.getUTCDay() || 7;
  const beijingTodayMidnightUtcMs =
    Date.UTC(beijingNow.getUTCFullYear(), beijingNow.getUTCMonth(), beijingNow.getUTCDate()) - BEIJING_OFFSET_MS;
  const weekStartUtcMs = beijingTodayMidnightUtcMs - (beijingDayOfWeek - 1) * DAY_MS;
  const weekEndUtcMs = weekStartUtcMs + 7 * DAY_MS;
  const weekStartDate = formatBeijingDateFromUtcMs(weekStartUtcMs);

  return {
    weekKey: `matching-week-${weekStartDate}`,
    weekStartUtcMs,
    weekEndUtcMs
  };
}

export function isInCurrentMatchingWeek(value: unknown, now = new Date()) {
  if (typeof value !== "string") return false;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return false;
  const week = getCurrentMatchingWeek(now);
  return timestamp >= week.weekStartUtcMs && timestamp < week.weekEndUtcMs;
}
