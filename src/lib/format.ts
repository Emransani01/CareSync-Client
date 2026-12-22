const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

/**
 * Formats an amount in Bangladeshi Taka (BDT) without relying on runtime ICU
 * currency symbols, which vary between environments.
 */
export function formatBdt(amount: number): string {
  return `৳${numberFormatter.format(amount)}`;
}

/** Formats integer poisha as whole-taka BDT for display. */
export function formatBdtPoisha(poisha: number): string {
  return formatBdt(Math.round(poisha / 100));
}

export function formatPoishaRange(
  range: { minPoisha: number; maxPoisha: number } | null,
  fallback = "Fee not listed",
): string {
  if (!range) {
    return fallback;
  }
  const min = formatBdtPoisha(range.minPoisha);
  const max = formatBdtPoisha(range.maxPoisha);
  return min === max ? min : `${min} – ${max}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

/** Formats an ISO timestamp in the platform timezone (Asia/Dhaka). */
export function formatDateTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : dateTimeFormatter.format(date);
}
