import { z } from "zod";

import { OBJECT_ID_PATTERN } from "@/lib/auth/schemas";
import { STRIPE_CHECKOUT_SESSION_ID_PATTERN } from "@/lib/api/payments";

/**
 * Checkout context for the Stripe return pages.
 *
 * The Server's success URL only includes `session_id`, and there is no public
 * endpoint that resolves a Stripe session to a payment. Before redirecting to
 * Checkout, the client stores the Server-issued payment id, appointment id,
 * and checkout session id in sessionStorage for THIS browser tab. Return pages
 * then verify the payment through the authenticated Server API and never trust
 * query parameters alone.
 *
 * No credential or access token is stored here.
 */
const STORAGE_KEY = "caresync:checkout";
const CHECKOUT_CONTEXT_EVENT = "caresync:checkout-context-change";

const objectIdSchema = z
  .string()
  .regex(OBJECT_ID_PATTERN, "Must be a valid identifier.");

const checkoutSessionIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(
    STRIPE_CHECKOUT_SESSION_ID_PATTERN,
    "Must be a valid Stripe Checkout session identifier.",
  );

const checkoutContextSchema = z
  .object({
    paymentId: objectIdSchema,
    appointmentId: objectIdSchema,
    sessionId: checkoutSessionIdSchema.optional(),
    createdAt: z.iso.datetime(),
  })
  .strict();

export const checkoutContextInputSchema = checkoutContextSchema.omit({
  createdAt: true,
});

export interface CheckoutContext {
  paymentId: string;
  appointmentId: string;
  sessionId?: string;
  createdAt: string;
}

export type CheckoutContextInput = z.infer<
  typeof checkoutContextInputSchema
>;

let cachedRaw: string | null | undefined;
let cachedValue: CheckoutContext | null = null;

function getStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function parseContext(raw: string | null): CheckoutContext | null {
  if (!raw) {
    return null;
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  const parsed = checkoutContextSchema.safeParse(decoded);
  return parsed.success ? parsed.data : null;
}

function notifyChange(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.dispatchEvent(new Event(CHECKOUT_CONTEXT_EVENT));
  } catch {
    // Notification is best-effort; the cached snapshot is still reset below.
  }
}

export function storeCheckoutContext(input: CheckoutContextInput): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }
  // Refuse to persist an invalid checkout reference (for example a malformed
  // Server response). The return page would otherwise be unable to verify it.
  const parsed = checkoutContextInputSchema.safeParse(input);
  if (!parsed.success) {
    return;
  }
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        paymentId: parsed.data.paymentId,
        appointmentId: parsed.data.appointmentId,
        ...(parsed.data.sessionId !== undefined
          ? { sessionId: parsed.data.sessionId }
          : {}),
        createdAt: new Date().toISOString(),
      }),
    );
    cachedRaw = undefined;
    notifyChange();
  } catch {
    // Storage can be unavailable in private mode; the return page will show
    // an honest "cannot verify" state instead of guessing.
  }
}

/** Re-exported for callers that need to validate a stored/returned context. */
export function isCheckoutSessionId(value: unknown): value is string {
  return checkoutSessionIdSchema.safeParse(value).success;
}

/**
 * Cached snapshot so `useSyncExternalStore` receives a stable value between
 * storage changes (required to avoid infinite re-renders and hydration drift).
 */
export function readCheckoutContext(): CheckoutContext | null {
  const raw = getStorage()?.getItem(STORAGE_KEY) ?? null;
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = parseContext(raw);
  }
  return cachedValue;
}

/** Server/hydration snapshot: no browser storage is available. */
export function getCheckoutServerSnapshot(): null {
  return null;
}

export function subscribeCheckoutContext(onChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  const handleChange = () => onChange();
  window.addEventListener("storage", handleChange);
  window.addEventListener(CHECKOUT_CONTEXT_EVENT, handleChange);
  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(CHECKOUT_CONTEXT_EVENT, handleChange);
  };
}

export function clearCheckoutContext(): void {
  getStorage()?.removeItem(STORAGE_KEY);
  cachedRaw = undefined;
  cachedValue = null;
  notifyChange();
}

/**
 * The Stripe `session_id` query parameter must match the stored session when
 * both are present. A mismatch means the return URL does not belong to the
 * checkout started in this tab.
 */
export function checkoutSessionMatches(
  context: CheckoutContext,
  sessionId: string | null,
): boolean {
  return !sessionId || !context.sessionId || sessionId === context.sessionId;
}
