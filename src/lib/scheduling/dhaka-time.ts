/**
 * Asia/Dhaka has a fixed UTC+06:00 offset (no daylight saving). Converting
 * dashboard date/time inputs explicitly avoids depending on the browser's
 * local timezone, which may differ from the clinic's.
 */
export const DHAKA_TIMEZONE = "Asia/Dhaka";
export const DHAKA_UTC_OFFSET_MINUTES = 6 * 60;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Validates a strict `YYYY-MM-DD` calendar date without local timezone input. */
export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/** Current Dhaka calendar day key (`YYYY-MM-DD`) for an instant. */
export function todayDhakaDateKey(now: Date = new Date()): string {
  return isoToDhakaDateTime(now.toISOString()).date;
}

/**
 * Extracts the `HH:mm` start/end time from a Server-provided Dhaka local
 * date-time string (for example `2026-08-03T09:00:00+06:00`). The string is
 * read directly so browser-local timezone conversion cannot shift it.
 */
export function dhakaTimeFromDateTime(value: string): string {
  const match = /^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2})/.exec(value);
  if (!match) {
    return "";
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    return "";
  }
  return `${match[1]}:${match[2]}`;
}

/**
 * Formats a Dhaka calendar date key for display without browser-local
 * timezone conversion (for example `2026-08-03` -> `Mon, 3 Aug 2026`).
 */
export function formatDhakaDateLabel(dateKey: string): string {
  if (!isValidDateKey(dateKey)) {
    return dateKey;
  }
  const [year, month, day] = dateKey.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return dateKey;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAY_LABELS[date.getUTCDay()];
  const monthLabel = MONTH_LABELS[month - 1];
  if (!weekday || !monthLabel) {
    return dateKey;
  }
  return `${weekday}, ${day} ${monthLabel} ${year}`;
}

/** Converts a Dhaka calendar date + `HH:mm` time to a UTC ISO instant. */
export function dhakaDateTimeToIso(
  date: string,
  time: string,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    hour === undefined ||
    minute === undefined ||
    hour > 23 ||
    minute > 59
  ) {
    return null;
  }
  const utcMs =
    Date.UTC(year, month - 1, day, hour, minute) -
    DHAKA_UTC_OFFSET_MINUTES * 60_000;
  const instant = new Date(utcMs);
  if (Number.isNaN(instant.getTime())) {
    return null;
  }
  const roundTrip = isoToDhakaDateTime(instant.toISOString());
  return roundTrip.date === date && roundTrip.time === time
    ? instant.toISOString()
    : null;
}

/** Presents a UTC ISO instant as Dhaka date and `HH:mm` time. */
export function isoToDhakaDateTime(iso: string): {
  date: string;
  time: string;
} {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: "", time: "" };
  }
  const shifted = new Date(
    parsed.getTime() + DHAKA_UTC_OFFSET_MINUTES * 60_000,
  );
  return {
    date: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
      shifted.getUTCDate(),
    )}`,
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
  };
}

/** Adds minutes to an `HH:mm` value, wrapping within the day. */
export function addMinutesToTime(time: string, minutes: number): string {
  if (!/^\d{2}:\d{2}$/.test(time) || !Number.isInteger(minutes)) {
    return time;
  }
  const [hour, minute] = time.split(":").map(Number);
  if (hour === undefined || minute === undefined) {
    return time;
  }
  const total = (hour * 60 + minute + minutes) % (24 * 60);
  const normalized = total < 0 ? total + 24 * 60 : total;
  return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`;
}

/** Converts `HH:mm` to minutes from midnight (for Server rule fields). */
export function timeToMinuteOfDay(time: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }
  const [hour, minute] = time.split(":").map(Number);
  if (hour === undefined || minute === undefined || hour > 23 || minute > 59) {
    return null;
  }
  return hour * 60 + minute;
}
