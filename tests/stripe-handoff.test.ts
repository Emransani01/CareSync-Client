import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  classifyStripeHandoffError,
  navigateToStripeCheckout,
  prepareStripeHandoff,
} from "@/features/payments/stripe-handoff";
import { readCheckoutContext } from "@/features/payments/checkout-context";
import { ApiError } from "@/lib/api/client";
import type { PaymentDto, PaymentInitiation } from "@/lib/api/payments";
import { createPaymentIdempotencyKey } from "@/lib/booking/idempotency-key";

const PAYMENT_ID = "680000000000000000000101";
const APPOINTMENT_ID = "680000000000000000000201";
const PATIENT_ID = "680000000000000000000301";
const OPERATOR_ID = "680000000000000000000401";
const SESSION_ID = "cs_test_abc123";
const REDIRECT_URL = `https://checkout.stripe.com/c/pay/${SESSION_ID}`;

function payment(overrides: Partial<PaymentDto> = {}): PaymentDto {
  return {
    id: PAYMENT_ID,
    appointmentId: APPOINTMENT_ID,
    bookingReference: APPOINTMENT_ID,
    patientId: PATIENT_ID,
    operatorId: OPERATOR_ID,
    amountPoisha: 150_050,
    amount: {
      poisha: 150_050,
      currency: "BDT",
      amount: "1,500.50",
      display: "BDT 1,500.50",
    },
    currency: "BDT",
    method: "stripe",
    status: "pending",
    settlementStatus: "unpaid",
    tranId: "MN1234567890ABCDEF",
    transactionId: "MN1234567890ABCDEF",
    stripeCheckoutSessionId: SESSION_ID,
    refundedAmountPoisha: 50_000,
    refundedAmount: {
      poisha: 50_000,
      currency: "BDT",
      amount: "500.00",
      display: "BDT 500.00",
    },
    createdAt: "2026-09-10T08:00:00.000Z",
    updatedAt: "2026-09-10T08:00:00.000Z",
    ...overrides,
  };
}

// Keep refund fields at zero for pending fixtures.
function pendingPayment(overrides: Partial<PaymentDto> = {}): PaymentDto {
  return payment({
    refundedAmountPoisha: 0,
    refundedAmount: {
      poisha: 0,
      currency: "BDT",
      amount: "0",
      display: "BDT 0",
    },
    ...overrides,
  });
}

function initiation(
  overrides: {
    payment?: PaymentDto;
    checkout?: PaymentInitiation["checkout"];
  } = {},
): PaymentInitiation {
  const hasCheckout = Object.prototype.hasOwnProperty.call(
    overrides,
    "checkout",
  );
  return {
    payment: overrides.payment ?? pendingPayment(),
    checkout: hasCheckout
      ? overrides.checkout
      : {
          provider: "stripe",
          redirectUrl: REDIRECT_URL,
          sessionId: SESSION_ID,
        },
    reused: false,
  };
}

const EXPECTED = { appointmentId: APPOINTMENT_ID, patientId: PATIENT_ID };

function captureError(operation: () => unknown): ApiError {
  try {
    operation();
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("Expected operation to throw an ApiError.");
}

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("prepareStripeHandoff", () => {
  it("stores validated checkout context and returns the trusted redirect URL", () => {
    const result = prepareStripeHandoff(initiation(), EXPECTED);

    expect(result).toMatchObject({
      kind: "redirect",
      redirectUrl: REDIRECT_URL,
    });
    expect(readCheckoutContext()).toMatchObject({
      paymentId: PAYMENT_ID,
      appointmentId: APPOINTMENT_ID,
      sessionId: SESSION_ID,
    });
  });

  it("falls back to the payment's stored session id when checkout omits it", () => {
    const result = prepareStripeHandoff(
      initiation({
        checkout: { provider: "stripe", redirectUrl: REDIRECT_URL },
      }),
      EXPECTED,
    );
    expect(result.kind).toBe("redirect");
    expect(readCheckoutContext()?.sessionId).toBe(SESSION_ID);
  });

  it("reports an already-settled response without storing context", () => {
    const result = prepareStripeHandoff(
      initiation({ payment: pendingPayment({ status: "paid", settlementStatus: "paid" }), checkout: undefined }),
      EXPECTED,
    );
    expect(result.kind).toBe("already-settled");
    expect(readCheckoutContext()).toBeNull();
  });

  it("rejects responses for a different appointment or patient before storing", () => {
    const otherAppointment = pendingPayment({
      appointmentId: "680000000000000000000999",
      bookingReference: "680000000000000000000999",
    });
    for (const [result, expected] of [
      [initiation({ payment: otherAppointment }), EXPECTED],
      [
        initiation({ payment: pendingPayment({ patientId: "680000000000000000000888" }) }),
        EXPECTED,
      ],
      [initiation(), { ...EXPECTED, appointmentId: "680000000000000000000777" }],
    ] as const) {
      const error = captureError(() =>
        prepareStripeHandoff(result, expected),
      );
      expect(error.code).toBe("INVALID_RESPONSE");
      expect(error.status).toBe(200);
    }
    expect(readCheckoutContext()).toBeNull();
  });

  it("rejects non-stripe payments and inconsistent or untrusted checkout details", () => {
    const cases: PaymentInitiation[] = [
      initiation({ payment: pendingPayment({ method: "pay_at_clinic" }) }),
      initiation({
        checkout: {
          provider: "stripe",
          redirectUrl: "https://evil.example.test/pay",
          sessionId: SESSION_ID,
        },
      }),
      initiation({
        checkout: {
          provider: "stripe",
          redirectUrl: REDIRECT_URL,
          sessionId: "cs_test_different",
        },
      }),
    ];
    for (const result of cases) {
      const error = captureError(() => prepareStripeHandoff(result, EXPECTED));
      expect(error).toMatchObject({
        status: 200,
        code: "INVALID_RESPONSE",
      });
    }
    expect(readCheckoutContext()).toBeNull();
  });
});

describe("navigateToStripeCheckout", () => {
  it("assigns a trusted Stripe Checkout URL", () => {
    const assign = vi.fn();
    navigateToStripeCheckout(REDIRECT_URL, assign);
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(REDIRECT_URL);
  });

  it("refuses to navigate to an untrusted URL", () => {
    const assign = vi.fn();
    for (const unsafe of [
      "https://evil.example.test/pay",
      "http://checkout.stripe.com/c/pay/cs_test_abc123",
      "javascript:alert(1)",
    ]) {
      const error = captureError(() =>
        navigateToStripeCheckout(unsafe, assign),
      );
      expect(error).toMatchObject({
        status: 200,
        code: "INVALID_RESPONSE",
      });
    }
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("classifyStripeHandoffError", () => {
  it("maps network, auth, role, and payment-specific Server errors honestly", () => {
    expect(
      classifyStripeHandoffError(
        new ApiError(0, "NETWORK_ERROR", "Unable to reach the CareSync API."),
      ).message,
    ).toMatch(/not opened/i);

    expect(
      classifyStripeHandoffError(
        new ApiError(401, "AUTH_INVALID_TOKEN", "The access token is invalid."),
      ).message,
    ).toMatch(/session has expired/i);

    expect(
      classifyStripeHandoffError(
        new ApiError(403, "AUTH_FORBIDDEN", "You do not have permission."),
      ).message,
    ).toMatch(/not allowed/i);

    expect(
      classifyStripeHandoffError(
        new ApiError(404, "RESOURCE_NOT_FOUND", "The requested resource was not found."),
      ).message,
    ).toMatch(/no longer available/i);

    const holdExpired = classifyStripeHandoffError(
      new ApiError(409, "APPOINTMENT_HOLD_EXPIRED", "The online booking hold has expired."),
    );
    expect(holdExpired.message).toContain("The online booking hold has expired.");
    expect(holdExpired.message).toMatch(/book a new slot/i);

    const notEligible = classifyStripeHandoffError(
      new ApiError(
        409,
        "PAYMENT_NOT_ELIGIBLE",
        "Only a pending online appointment within its hold window can be paid online.",
      ),
    );
    expect(notEligible.message).toBe(
      "Only a pending online appointment within its hold window can be paid online.",
    );

    const unavailable = classifyStripeHandoffError(
      new ApiError(
        502,
        "PAYMENT_GATEWAY_UNAVAILABLE",
        "The payment provider is temporarily unavailable. Please try again.",
      ),
    );
    expect(unavailable.message).toBe(
      "The payment provider is temporarily unavailable. Please try again.",
    );

    const invalid = classifyStripeHandoffError(
      new ApiError(
        200,
        "INVALID_RESPONSE",
        "CareSync returned an untrusted checkout link, so no payment page was opened.",
      ),
    );
    expect(invalid.message).toMatch(/no payment page was opened/i);
  });

  it("asks for a new payment attempt key only after IDEMPOTENCY_CONFLICT", () => {
    const conflict = classifyStripeHandoffError(
      new ApiError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "The idempotency key was already used with different request details.",
      ),
    );
    expect(conflict.action).toBe("new-payment-attempt");
    expect(conflict.message).toMatch(/new payment attempt/i);

    const other = classifyStripeHandoffError(
      new ApiError(
        502,
        "PAYMENT_GATEWAY_UNAVAILABLE",
        "The payment provider is temporarily unavailable. Please try again.",
      ),
    );
    expect(other.action).toBeUndefined();
  });
});

describe("createPaymentIdempotencyKey", () => {
  it("generates unique Server-compatible payment keys", () => {
    const keys = Array.from({ length: 5 }, () =>
      createPaymentIdempotencyKey(),
    );
    expect(new Set(keys).size).toBe(5);
    for (const key of keys) {
      expect(key).toMatch(/^payment-[A-Za-z0-9._:-]+$/);
      expect(key.length).toBeLessThanOrEqual(128);
    }
  });
});
