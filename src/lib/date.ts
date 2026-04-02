export const DUBAI_TIME_ZONE = "Asia/Dubai";

const dubaiDateFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: DUBAI_TIME_ZONE,
});

const dubaiTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: DUBAI_TIME_ZONE,
});

function parseIsoDateAtUtcNoon(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

export function todayIso() {
  return dubaiDateFormatter.format(new Date());
}

export function formatDate(value: Date | string) {
  const date = typeof value === "string" ? parseIsoDateAtUtcNoon(value) : value;
  return dubaiDateFormatter.format(date);
}

export function formatDubaiTime(value: Date) {
  return dubaiTimeFormatter.format(value);
}

export function getDubaiTimestampParts(value = new Date()) {
  return {
    businessDate: formatDate(value),
    businessTime: formatDubaiTime(value),
    loggedAtIso: value.toISOString(),
  };
}

export function addDays(dateLike: string, days: number) {
  const date = parseIsoDateAtUtcNoon(dateLike);
  date.setUTCDate(date.getUTCDate() + days);
  return formatDate(date);
}

export function subtractDays(dateLike: string, days: number) {
  return addDays(dateLike, -days);
}

export function compareIsoDates(left?: string, right?: string) {
  if (!left && !right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  return left.localeCompare(right);
}

export function isSameDay(left?: string, right?: string) {
  return Boolean(left && right && left === right);
}

export function isBeforeDay(left?: string, right?: string) {
  return Boolean(left && right && left < right);
}

export function isAfterDay(left?: string, right?: string) {
  return Boolean(left && right && left > right);
}
