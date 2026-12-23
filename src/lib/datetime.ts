export const APP_TIME_ZONE = "Asia/Jakarta";

type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function getDateParts(date: Date): DateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => {
    const part = parts.find((item) => item.type === type)?.value;
    if (!part) throw new Error(`Bagian tanggal ${type} tidak tersedia.`);
    return Number(part);
  };
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

function getCalendarDateParts(date: Date): Pick<DateParts, "year" | "month" | "day"> {
  const parts = getDateParts(date);
  return { year: parts.year, month: parts.month, day: parts.day };
}

function parseDateKey(value: string): Pick<DateParts, "year" | "month" | "day"> {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error("Format tanggal harus YYYY-MM-DD.");
  const [, yearText, monthText, dayText] = match;
  const parts = { year: Number(yearText), month: Number(monthText), day: Number(dayText) };
  const check = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (check.getUTCFullYear() !== parts.year || check.getUTCMonth() + 1 !== parts.month || check.getUTCDate() !== parts.day) {
    throw new Error("Tanggal tidak valid.");
  }
  return parts;
}

function shiftCalendarDate(parts: Pick<DateParts, "year" | "month" | "day">, days: number) {
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() };
}

function localMidnightUtc(parts: Pick<DateParts, "year" | "month" | "day">): Date {
  const target = Date.UTC(parts.year, parts.month - 1, parts.day);
  let timestamp = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const actual = getDateParts(new Date(timestamp));
    const actualAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const difference = target - actualAsUtc;
    if (difference === 0) break;
    timestamp += difference;
  }
  return new Date(timestamp);
}

function rangeForCalendarDate(parts: Pick<DateParts, "year" | "month" | "day">) {
  return {
    start: localMidnightUtc(parts),
    end: localMidnightUtc(shiftCalendarDate(parts, 1)),
  };
}

export function getAppDateKey(date = new Date()): string {
  const { year, month, day } = getDateParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getAppTimeKey(date = new Date()): string {
  const { hour, minute } = getDateParts(date);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function formatAppDate(date: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat("id-ID", { ...options, timeZone: APP_TIME_ZONE }).format(new Date(date));
}

export function parseAppDate(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return localMidnightUtc(parseDateKey(value));
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Tanggal tidak valid.");
  return date;
}

/**
 * Like parseAppDate, but a date without a time gets the current clock time
 * (WIB) instead of midnight, e.g. "kemarin" sent at 19:05 becomes yesterday 19:05.
 */
export function parseAppDateAtCurrentTime(value: string, now = new Date()): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return parseAppDate(value);
  const sinceMidnight = now.getTime() - localMidnightUtc(getCalendarDateParts(now)).getTime();
  return new Date(localMidnightUtc(parseDateKey(value)).getTime() + sinceMidnight);
}

export function parseAppDateTime(dateValue: string, timeValue: string): Date {
  const date = parseDateKey(dateValue);
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeValue);
  if (!match) throw new Error("Format waktu harus HH:mm.");
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return new Date(localMidnightUtc(date).getTime() + (hours * 60 + minutes) * 60_000);
}

export function getAppDayRange(date = new Date()) {
  return rangeForCalendarDate(getCalendarDateParts(date));
}

export function getAppWeekRange(date = new Date()) {
  const today = getCalendarDateParts(date);
  const weekday = new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay();
  const weekStart = shiftCalendarDate(today, -((weekday + 6) % 7));
  return {
    start: localMidnightUtc(weekStart),
    end: localMidnightUtc(shiftCalendarDate(weekStart, 7)),
  };
}

export function getAppDateRange(value: string) {
  const parts = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? parseDateKey(value)
    : getCalendarDateParts(parseAppDate(value));
  return rangeForCalendarDate(parts);
}

export function getAppMonthRange(date = new Date()) {
  const { year, month } = getDateParts(date);
  const start = localMidnightUtc({ year, month, day: 1 });
  const nextMonth = new Date(Date.UTC(year, month, 1));
  const end = localMidnightUtc({
    year: nextMonth.getUTCFullYear(),
    month: nextMonth.getUTCMonth() + 1,
    day: 1,
  });
  return { start, end };
}

export function getCalendarDayDifference(from: string | Date, to: string | Date): number {
  const getParts = (value: string | Date) => {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return parseDateKey(value);
    return getCalendarDateParts(new Date(value));
  };
  const start = getParts(from);
  const end = getParts(to);
  const startDay = Date.UTC(start.year, start.month - 1, start.day);
  const endDay = Date.UTC(end.year, end.month - 1, end.day);
  return Math.round((endDay - startDay) / 86_400_000);
}
