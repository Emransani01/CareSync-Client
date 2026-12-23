/**
 * Booking idempotency keys must match the Server's accepted format: 1–128
 * characters from `A-Za-z0-9._:-`. A generated key identifies one logical
 * booking attempt and is reused when that attempt is retried.
 */
const BOOKING_IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]+$/;
const BOOKING_IDEMPOTENCY_KEY_MAX_LENGTH = 128;

function randomHex(byteLength: number): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    const bytes = new Uint8Array(byteLength);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  }
  let random = "";
  while (random.length < byteLength * 2) {
    random += Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, "0");
  }
  return random.slice(0, byteLength * 2);
}

function createScopedIdempotencyKey(prefix: "booking" | "payment"): string {
  const key =
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
      ? `${prefix}-${globalThis.crypto.randomUUID()}`
      : `${prefix}-${Date.now().toString(36)}-${randomHex(12)}`;

  // Defensive guard in case a runtime UUID contains unexpected characters.
  if (
    key.length > BOOKING_IDEMPOTENCY_KEY_MAX_LENGTH ||
    !BOOKING_IDEMPOTENCY_KEY_PATTERN.test(key)
  ) {
    return `${prefix}-${Date.now().toString(36)}-${randomHex(16)}`;
  }
  return key;
}

export function createBookingIdempotencyKey(): string {
  return createScopedIdempotencyKey("booking");
}

/**
 * Generates a Server-compatible idempotency key for payment initiation. The
 * key identifies one logical payment attempt for an appointment and is reused
 * when that attempt is retried.
 */
export function createPaymentIdempotencyKey(): string {
  return createScopedIdempotencyKey("payment");
}
