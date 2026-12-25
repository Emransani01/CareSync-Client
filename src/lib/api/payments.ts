import { z } from "zod";

import { OBJECT_ID_PATTERN } from "@/lib/auth/schemas";

import { ApiError, apiRequest } from "./client";
import { moneyPresentationSchema } from "./money";
import { paginationSchema } from "./pagination";

/**
 * Payment DTO contract (server/src/payments/paymentDtos.ts). Includes the
 * persisted lifecycle status plus the explicit Paid/Unpaid settlement
 * projection, transaction ID, and booking reference.
 */
export const PAYMENT_METHODS = [
  "stripe",
  "sslcommerz",
  "pay_at_clinic",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "cancelled",
  "partially_refunded",
  "refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SETTLEMENT_STATUSES = ["paid", "unpaid"] as const;
export type SettlementStatus = (typeof SETTLEMENT_STATUSES)[number];

const PAID_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "paid",
  "partially_refunded",
  "refunded",
];

export const PAYMENT_IDEMPOTENCY_KEY_MAX_LENGTH = 128;

const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_PATTERN, "Must be a valid identifier.");

const paymentIdempotencyKeySchema = z
  .string()
  .trim()
  .min(1, "idempotencyKey must not be empty.")
  .max(
    PAYMENT_IDEMPOTENCY_KEY_MAX_LENGTH,
    "idempotencyKey is too long.",
  )
  .regex(
    /^[A-Za-z0-9._:-]+$/,
    "idempotencyKey may only contain letters, digits, dot, underscore, colon, and hyphen.",
  );

const isoInstantSchema = z.iso.datetime();

/** Stripe Checkout session IDs are `cs_test_...` or `cs_live_...`. */
export const STRIPE_CHECKOUT_SESSION_ID_PATTERN =
  /^cs_(test|live)_[A-Za-z0-9]+$/;

const stripeCheckoutSessionIdSchema = z
  .string()
  .min(1, "Checkout session ID must not be empty.")
  .max(255, "Checkout session ID is too long.")
  .regex(
    STRIPE_CHECKOUT_SESSION_ID_PATTERN,
    "Must be a valid Stripe Checkout session identifier.",
  );

export const STRIPE_CHECKOUT_HOSTNAME = "checkout.stripe.com";
export const STRIPE_CHECKOUT_URL_MAX_LENGTH = 2048;

/**
 * Only HTTPS Stripe-hosted Checkout URLs may be used as a browser redirect
 * destination. The check rejects credentials, non-default ports, lookalike
 * hosts, non-Checkout paths, and any non-HTTPS scheme so a malformed or
 * tampered Server response can never send the patient to an arbitrary site.
 */
export function isTrustedStripeCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  if (
    value.length === 0 ||
    value.length > STRIPE_CHECKOUT_URL_MAX_LENGTH ||
    value !== value.trim() ||
    /[\u0000-\u0020\u007f]/.test(value)
  ) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.username === "" &&
    url.password === "" &&
    url.port === "" &&
    url.hostname.toLowerCase() === STRIPE_CHECKOUT_HOSTNAME &&
    url.pathname.length > 1
  );
}

const stripeCheckoutRedirectUrlSchema = z
  .string()
  .max(
    STRIPE_CHECKOUT_URL_MAX_LENGTH,
    "Checkout redirect URL is too long.",
  )
  .refine(
    isTrustedStripeCheckoutUrl,
    "Checkout redirect URL must be an HTTPS URL on checkout.stripe.com.",
  );

export const stripeCheckoutSchema = z
  .object({
    provider: z.literal("stripe"),
    redirectUrl: stripeCheckoutRedirectUrlSchema,
    sessionId: stripeCheckoutSessionIdSchema.optional(),
  })
  .strict();

export type StripeCheckout = z.infer<typeof stripeCheckoutSchema>;

/**
 * Strict PaymentDto contract. Mirrors the Server's `toPaymentDto` output:
 * identifiers are ObjectIds, timestamps are ISO instants, and the settlement
 * projection, money presentations, and booking reference stay consistent with
 * the persisted fields.
 */
export const paymentSchema = z
  .object({
    id: objectIdSchema,
    appointmentId: objectIdSchema,
    bookingReference: objectIdSchema,
    patientId: objectIdSchema,
    operatorId: objectIdSchema,
    amountPoisha: z.number().int().nonnegative(),
    amount: moneyPresentationSchema,
    currency: z.literal("BDT"),
    method: z.enum(PAYMENT_METHODS),
    status: z.enum(PAYMENT_STATUSES),
    settlementStatus: z.enum(SETTLEMENT_STATUSES),
    tranId: z.string().min(1).max(128).optional(),
    transactionId: z.string().min(1).max(128).nullable(),
    stripeCheckoutSessionId: stripeCheckoutSessionIdSchema.optional(),
    stripePaymentIntentId: z.string().min(1).max(255).optional(),
    paidAt: isoInstantSchema.optional(),
    failedAt: isoInstantSchema.optional(),
    refundedAmountPoisha: z.number().int().nonnegative(),
    refundedAmount: moneyPresentationSchema,
    refundedAt: isoInstantSchema.optional(),
    createdAt: isoInstantSchema,
    updatedAt: isoInstantSchema,
  })
  .strict()
  .superRefine((payment, context) => {
    if (payment.bookingReference !== payment.appointmentId) {
      context.addIssue({
        code: "custom",
        path: ["bookingReference"],
        message: "bookingReference must match appointmentId.",
      });
    }
    if (payment.amount.poisha !== payment.amountPoisha) {
      context.addIssue({
        code: "custom",
        path: ["amount", "poisha"],
        message: "amount.poisha must match amountPoisha.",
      });
    }
    if (payment.refundedAmount.poisha !== payment.refundedAmountPoisha) {
      context.addIssue({
        code: "custom",
        path: ["refundedAmount", "poisha"],
        message: "refundedAmount.poisha must match refundedAmountPoisha.",
      });
    }
    const expectedSettlement = PAID_PAYMENT_STATUSES.includes(payment.status)
      ? "paid"
      : "unpaid";
    if (payment.settlementStatus !== expectedSettlement) {
      context.addIssue({
        code: "custom",
        path: ["settlementStatus"],
        message: `settlementStatus must be "${expectedSettlement}" for status "${payment.status}".`,
      });
    }
  });

export type PaymentDto = z.infer<typeof paymentSchema>;

const paymentListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ items: z.array(paymentSchema) }),
});

const patientPaymentListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(paymentSchema),
    pagination: paginationSchema,
  }),
});

const paymentResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ payment: paymentSchema }),
});

function invalidPaymentRequestError(
  issues: z.ZodError["issues"],
): ApiError {
  return new ApiError(
    400,
    "VALIDATION_ERROR",
    "Request validation failed.",
    issues.map((issue) => ({
      path: issue.path.map(String).join(".") || "(root)",
      code: issue.code,
      message: issue.message,
    })),
  );
}

function requireObjectId(value: string): string {
  const parsed = objectIdSchema.safeParse(value);
  if (!parsed.success) {
    throw invalidPaymentRequestError(parsed.error.issues);
  }
  return parsed.data;
}

export async function listPaymentsForAppointment(
  appointmentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<PaymentDto[]> {
  const id = requireObjectId(appointmentId);
  const response = await apiRequest(
    `/payments/appointments/${encodeURIComponent(id)}`,
    {
      schema: paymentListResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.items;
}

export interface PatientPaymentListQuery {
  page?: number;
  limit?: number;
}

/**
 * Patient-owned payment history via `GET /api/v1/payments/me`. The Server
 * derives the patient from the bearer token and returns newest-first pages.
 */
export async function listMyPayments(
  query: PatientPaymentListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/payments/me", {
    schema: patientPaymentListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getPayment(
  paymentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<PaymentDto> {
  const id = requireObjectId(paymentId);
  const response = await apiRequest(`/payments/${encodeURIComponent(id)}`, {
    schema: paymentResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.payment;
}

const paymentInitiationResponseSchema = z.object({
  success: z.literal(true),
  data: z
    .object({
      payment: paymentSchema,
      checkout: stripeCheckoutSchema.optional(),
      reused: z.boolean(),
    })
    .strict(),
});

export type PaymentInitiation = z.infer<
  typeof paymentInitiationResponseSchema
>["data"];

/**
 * Client request contract for POST /api/v1/payments/initiate. Mirrors the
 * Server's strict `paymentInitiateSchema` (appointmentId plus optional
 * idempotencyKey) and rejects any client-computed fee, status, or ownership
 * fields before a request is sent.
 */
export const paymentInitiateSchema = z
  .object({
    appointmentId: objectIdSchema,
    idempotencyKey: paymentIdempotencyKeySchema.optional(),
  })
  .strict();

export type PaymentInitiateInput = z.infer<typeof paymentInitiateSchema>;

/**
 * Starts (or reuses) a Server-side Stripe Checkout session for a pending online
 * appointment via POST /api/v1/payments/initiate.
 *
 * As with appointment creation, the idempotency key is sent in the
 * `Idempotency-Key` header (now allowed by the Server CORS configuration)
 * rather than the JSON body; `withIdempotencyHeader()` gives the header
 * precedence and still accepts a body key from older callers. The returned
 * redirect URL is validated against the trusted Stripe Checkout host.
 */
export async function initiatePayment(
  input: PaymentInitiateInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<PaymentInitiation> {
  const parsed = paymentInitiateSchema.safeParse(input);
  if (!parsed.success) {
    throw invalidPaymentRequestError(parsed.error.issues);
  }
  const { appointmentId, idempotencyKey } = parsed.data;
  const response = await apiRequest("/payments/initiate", {
    method: "POST",
    body: {
      appointmentId,
    },
    schema: paymentInitiationResponseSchema,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(idempotencyKey !== undefined
        ? { "Idempotency-Key": idempotencyKey }
        : {}),
    },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

const adminTransactionListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(paymentSchema),
    pagination: paginationSchema,
  }),
});

export interface AdminTransactionListQuery {
  status?: PaymentStatus;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export async function listAdminTransactions(
  query: AdminTransactionListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/admin/transactions", {
    schema: adminTransactionListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}
