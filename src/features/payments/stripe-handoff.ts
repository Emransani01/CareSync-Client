import { ApiError } from "@/lib/api/client";
import {
  isTrustedStripeCheckoutUrl,
  type PaymentDto,
  type PaymentInitiation,
} from "@/lib/api/payments";
import { errorMessageFor } from "@/lib/auth/form-errors";

import { storeCheckoutContext } from "./checkout-context";

export interface PaymentHandoffExpectation {
  appointmentId: string;
  patientId: string;
}

export type StripeCheckoutHandoff =
  | { kind: "redirect"; redirectUrl: string; payment: PaymentDto }
  | { kind: "already-settled"; payment: PaymentDto };

export interface StripeHandoffFailure {
  message: string;
  /**
   * `"new-payment-attempt"` means the previous idempotency key must not be
   * reused (the Server reported a conflict); the next click starts fresh.
   * Otherwise retrying reuses the same key and Server payment session.
   */
  action?: "new-payment-attempt";
}

function invalidHandoffResponse(message: string): ApiError {
  return new ApiError(200, "INVALID_RESPONSE", message);
}

/**
 * Validates a successful POST /payments/initiate response against the
 * appointment the patient is paying for. Only a response whose payment belongs
 * to that exact appointment and patient, and whose checkout URL passes the
 * trusted Stripe Checkout check, is allowed to store context or redirect.
 */
export function prepareStripeHandoff(
  result: PaymentInitiation,
  expected: PaymentHandoffExpectation,
): StripeCheckoutHandoff {
  const { payment, checkout } = result;
  if (
    payment.appointmentId !== expected.appointmentId ||
    payment.patientId !== expected.patientId
  ) {
    throw invalidHandoffResponse(
      "CareSync returned a checkout that does not match this appointment.",
    );
  }
  if (payment.method !== "stripe") {
    throw invalidHandoffResponse(
      "CareSync returned a checkout for an unsupported payment method.",
    );
  }
  if (!checkout) {
    return { kind: "already-settled", payment };
  }
  if (
    checkout.provider !== "stripe" ||
    !isTrustedStripeCheckoutUrl(checkout.redirectUrl)
  ) {
    throw invalidHandoffResponse(
      "CareSync returned an untrusted checkout link, so no payment page was opened.",
    );
  }
  if (
    checkout.sessionId !== undefined &&
    payment.stripeCheckoutSessionId !== undefined &&
    checkout.sessionId !== payment.stripeCheckoutSessionId
  ) {
    throw invalidHandoffResponse(
      "CareSync returned inconsistent checkout session details.",
    );
  }
  const sessionId = checkout.sessionId ?? payment.stripeCheckoutSessionId;
  storeCheckoutContext({
    paymentId: payment.id,
    appointmentId: payment.appointmentId,
    ...(sessionId !== undefined ? { sessionId } : {}),
  });
  return {
    kind: "redirect",
    redirectUrl: checkout.redirectUrl,
    payment,
  };
}

/**
 * Navigates to a validated Stripe Checkout URL. Re-validates immediately
 * before navigation as defense in depth: arbitrary or malformed URLs are
 * rejected and never assigned to `window.location`.
 */
export function navigateToStripeCheckout(
  url: string,
  assign: (target: string) => void = (target) => {
    window.location.assign(target);
  },
): void {
  if (!isTrustedStripeCheckoutUrl(url)) {
    throw invalidHandoffResponse(
      "CareSync returned an untrusted checkout link, so no payment page was opened.",
    );
  }
  assign(url);
}

/**
 * Turns any payment-initiation failure into honest, patient-facing guidance
 * using only real Server statuses/codes. No failure state claims payment
 * succeeded.
 */
export function classifyStripeHandoffError(
  error: unknown,
): StripeHandoffFailure {
  if (error instanceof ApiError) {
    if (error.code === "IDEMPOTENCY_CONFLICT") {
      return {
        message:
          "The previous payment attempt key could not be reused. Start a new payment attempt to try again.",
        action: "new-payment-attempt",
      };
    }
    if (error.isNetworkError) {
      return {
        message:
          "We couldn't reach CareSync, so the secure payment page was not opened. Check your connection and try again; retrying reuses the same payment attempt.",
      };
    }
    if (error.isUnauthorized) {
      return {
        message:
          "Your session has expired. Sign in again to continue this payment.",
      };
    }
    if (error.isForbidden) {
      return {
        message:
          "Your account is not allowed to start a payment for this appointment.",
      };
    }
    if (error.code === "APPOINTMENT_HOLD_EXPIRED") {
      return {
        message: `${error.message} Cancel this appointment and book a new slot.`,
      };
    }
    if (error.code === "PAYMENT_NOT_ELIGIBLE") {
      return {
        message:
          error.message ||
          "Only a pending online appointment within its hold window can be paid online.",
      };
    }
    if (error.code === "PAYMENT_GATEWAY_UNAVAILABLE") {
      return {
        message:
          error.message ||
          "The payment provider is temporarily unavailable. Please try again.",
      };
    }
    if (error.status === 404 || error.code === "RESOURCE_NOT_FOUND") {
      return {
        message:
          "This appointment is no longer available in your account. Refresh your appointments and try again.",
      };
    }
    if (error.code === "INVALID_RESPONSE") {
      return {
        message:
          error.message ||
          "CareSync returned an unexpected checkout response, so no payment page was opened. Please try again.",
      };
    }
    return {
      message:
        error.message || "The payment could not be started. Please try again.",
    };
  }
  return { message: errorMessageFor(error) };
}
