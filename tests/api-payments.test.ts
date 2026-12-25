import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/client";
import {
  getPayment,
  initiatePayment,
  isTrustedStripeCheckoutUrl,
  listMyPayments,
  listPaymentsForAppointment,
  type PaymentDto,
  type PaymentInitiateInput,
} from "@/lib/api/payments";

const PAYMENT_ID = "680000000000000000000101";
const APPOINTMENT_ID = "680000000000000000000201";
const PATIENT_ID = "680000000000000000000301";
const OPERATOR_ID = "680000000000000000000401";
const SESSION_ID = "cs_test_abc123";
const REDIRECT_URL = `https://checkout.stripe.com/c/pay/${SESSION_ID}`;

function pendingPayment(overrides: Partial<PaymentDto> = {}): PaymentDto {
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
    refundedAmountPoisha: 0,
    refundedAmount: {
      poisha: 0,
      currency: "BDT",
      amount: "0",
      display: "BDT 0",
    },
    createdAt: "2026-09-10T08:00:00.000Z",
    updatedAt: "2026-09-10T08:00:00.000Z",
    ...overrides,
  };
}

function paidPayment(overrides: Partial<PaymentDto> = {}): PaymentDto {
  return pendingPayment({
    status: "paid",
    settlementStatus: "paid",
    stripePaymentIntentId: "pi_test_abc123",
    paidAt: "2026-09-10T08:05:00.000Z",
    updatedAt: "2026-09-10T08:05:00.000Z",
    ...overrides,
  });
}

function initiationPayload(options: {
  payment?: PaymentDto;
  checkout?: unknown;
  reused?: boolean;
} = {}) {
  const payment = options.payment ?? pendingPayment();
  return {
    success: true,
    data: {
      payment,
      ...(options.checkout !== undefined
        ? { checkout: options.checkout }
        : {
            checkout: {
              provider: "stripe",
              redirectUrl: REDIRECT_URL,
              sessionId: SESSION_ID,
            },
          }),
      reused: options.reused ?? false,
    },
  };
}

function jsonResponse(payload: unknown, status = 201): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): Response {
  return jsonResponse(
    {
      success: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    status,
  );
}

function firstCall(
  fetchMock: { mock: { calls: unknown[][] } },
): [RequestInfo | URL, RequestInit?] {
  return (fetchMock.mock.calls[0] ?? []) as [RequestInfo | URL, RequestInit?];
}

function headersOf(init: RequestInit | undefined): Record<string, string> {
  return (init?.headers ?? {}) as Record<string, string>;
}

function headerValue(
  headers: Record<string, string>,
  name: string,
): string | undefined {
  const key = Object.keys(headers).find(
    (entry) => entry.toLowerCase() === name.toLowerCase(),
  );
  return key ? headers[key] : undefined;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("initiatePayment API wrapper", () => {
  it("sends the idempotency key in the Idempotency-Key header, not the JSON body, with bearer auth", async () => {
    const payload = initiationPayload();
    const fetchMock = vi.fn(async () => jsonResponse(payload, 201));
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    const result = await initiatePayment(
      {
        appointmentId: ` ${APPOINTMENT_ID} `,
        idempotencyKey: "  payment:attempt-1  ",
      },
      "patient-token",
      { signal: controller.signal },
    );

    expect(result).toEqual(payload.data);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe("http://localhost:5000/api/v1/payments/initiate");
    expect(init).toMatchObject({
      method: "POST",
      credentials: "omit",
      cache: "no-store",
    });
    expect(init?.signal).toBe(controller.signal);

    const headers = headersOf(init);
    expect(headers.authorization).toBe("Bearer patient-token");
    expect(headers["content-type"]).toBe("application/json");
    expect(headerValue(headers, "idempotency-key")).toBe("payment:attempt-1");

    expect(init?.body).toBe(
      JSON.stringify({
        appointmentId: APPOINTMENT_ID,
      }),
    );
  });

  it("omits the Idempotency-Key header when absent and returns an already-settled response without checkout", async () => {
    const payment = paidPayment();
    const payload = initiationPayload({ payment, reused: true });
    const fetchMock = vi.fn(async () => jsonResponse(payload, 200));
    vi.stubGlobal("fetch", fetchMock);

    const result = await initiatePayment(
      { appointmentId: APPOINTMENT_ID },
      "patient-token",
    );

    expect(result).toEqual({
      payment,
      checkout: {
        provider: "stripe",
        redirectUrl: REDIRECT_URL,
        sessionId: SESSION_ID,
      },
      reused: true,
    });
    const [, init] = firstCall(fetchMock);
    expect(headerValue(headersOf(init), "idempotency-key")).toBeUndefined();
    expect(JSON.parse(String(init?.body))).toEqual({
      appointmentId: APPOINTMENT_ID,
    });

    const settledFetch = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: { payment, reused: true },
      }),
    );
    vi.stubGlobal("fetch", settledFetch);
    const settled = await initiatePayment(
      { appointmentId: APPOINTMENT_ID, idempotencyKey: "payment:already" },
      "patient-token",
    );
    expect(settled.checkout).toBeUndefined();
    expect(settled.payment.status).toBe("paid");
    expect(settled.reused).toBe(true);
  });

  it.each([
    [
      "a malformed appointmentId",
      { appointmentId: "not-an-id" },
      "appointmentId",
    ],
    [
      "a blank idempotencyKey",
      { appointmentId: APPOINTMENT_ID, idempotencyKey: "   " },
      "idempotencyKey",
    ],
    [
      "an idempotencyKey with unsupported characters",
      { appointmentId: APPOINTMENT_ID, idempotencyKey: "bad key!" },
      "idempotencyKey",
    ],
    [
      "an idempotencyKey longer than 128 characters",
      { appointmentId: APPOINTMENT_ID, idempotencyKey: "a".repeat(129) },
      "idempotencyKey",
    ],
    [
      "client-computed fee, status, or ownership fields",
      {
        appointmentId: APPOINTMENT_ID,
        amountPoisha: 1,
        status: "paid",
        patientId: PATIENT_ID,
        method: "pay_at_clinic",
      },
      undefined,
    ],
  ])(
    "rejects %s before making a request",
    async (_label, input, expectedPath) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      const error = await initiatePayment(
        input as unknown as PaymentInitiateInput,
        "patient-token",
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect(apiError.code).toBe("VALIDATION_ERROR");
      expect(apiError.message).toBe("Request validation failed.");
      expect(Array.isArray(apiError.details)).toBe(true);
      if (expectedPath !== undefined) {
        expect(apiError.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ path: expectedPath }),
          ]),
        );
      }
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("maps the real Server payment initiation error envelopes", async () => {
    const cases = [
      [400, "VALIDATION_ERROR", "Request validation failed."],
      [401, "AUTH_REQUIRED", "Authentication is required."],
      [403, "AUTH_FORBIDDEN", "You do not have permission."],
      [404, "RESOURCE_NOT_FOUND", "The requested resource was not found."],
      [
        409,
        "PAYMENT_NOT_ELIGIBLE",
        "Only a pending online appointment within its hold window can be paid online.",
      ],
      [409, "APPOINTMENT_HOLD_EXPIRED", "The online booking hold has expired."],
      [
        409,
        "IDEMPOTENCY_CONFLICT",
        "The idempotency key was already used with different request details.",
      ],
      [500, "INTERNAL_SERVER_ERROR", "The appointment fee snapshot is invalid."],
      [
        502,
        "PAYMENT_GATEWAY_UNAVAILABLE",
        "The payment provider is temporarily unavailable. Please try again.",
      ],
    ] as const;

    for (const [status, code, message] of cases) {
      const fetchMock = vi.fn(async () =>
        errorResponse(status, code, message),
      );
      vi.stubGlobal("fetch", fetchMock);

      const error = await initiatePayment(
        { appointmentId: APPOINTMENT_ID, idempotencyKey: "payment-attempt-1" },
        "patient-token",
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status, code, message });
    }
  });

  it("maps network failures to ApiError(0, NETWORK_ERROR)", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);

    const error = await initiatePayment(
      { appointmentId: APPOINTMENT_ID },
      "patient-token",
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
      message:
        "Unable to reach the CareSync API. Please check your connection and try again.",
    });
  });

  it.each([
    [
      "a missing payment record",
      { success: true, data: { reused: false } },
    ],
    [
      "an unsupported checkout provider",
      initiationPayload({
        checkout: {
          provider: "paypal",
          redirectUrl: REDIRECT_URL,
          sessionId: SESSION_ID,
        },
      }),
    ],
    [
      "an http Checkout URL",
      initiationPayload({
        checkout: {
          provider: "stripe",
          redirectUrl: "http://checkout.stripe.com/c/pay/cs_test_abc123",
          sessionId: SESSION_ID,
        },
      }),
    ],
    [
      "an arbitrary external redirect host",
      initiationPayload({
        checkout: {
          provider: "stripe",
          redirectUrl: "https://evil.example.test/payments/success",
          sessionId: SESSION_ID,
        },
      }),
    ],
    [
      "a lookalike Stripe host",
      initiationPayload({
        checkout: {
          provider: "stripe",
          redirectUrl:
            "https://checkout.stripe.com.evil.test/c/pay/cs_test_abc123",
          sessionId: SESSION_ID,
        },
      }),
    ],
    [
      "credentials in the Checkout URL",
      initiationPayload({
        checkout: {
          provider: "stripe",
          redirectUrl:
            "https://user:pass@checkout.stripe.com/c/pay/cs_test_abc123",
          sessionId: SESSION_ID,
        },
      }),
    ],
    [
      "a non-default port in the Checkout URL",
      initiationPayload({
        checkout: {
          provider: "stripe",
          redirectUrl:
            "https://checkout.stripe.com:8443/c/pay/cs_test_abc123",
          sessionId: SESSION_ID,
        },
      }),
    ],
    [
      "a javascript URL",
      initiationPayload({
        checkout: {
          provider: "stripe",
          redirectUrl: "javascript:alert(1)",
          sessionId: SESSION_ID,
        },
      }),
    ],
    [
      "a malformed Checkout session ID",
      initiationPayload({
        checkout: {
          provider: "stripe",
          redirectUrl: REDIRECT_URL,
          sessionId: "not-a-stripe-session",
        },
      }),
    ],
    [
      "a loose payment id",
      initiationPayload({ payment: pendingPayment({ id: "payment" }) }),
    ],
    [
      "an inconsistent settlement projection",
      initiationPayload({
        payment: pendingPayment({ settlementStatus: "paid" }),
      }),
    ],
    [
      "a mismatched booking reference",
      initiationPayload({
        payment: pendingPayment({ bookingReference: PATIENT_ID }),
      }),
    ],
    [
      "a mismatched amount presentation",
      initiationPayload({
        payment: pendingPayment({
          amount: {
            poisha: 1,
            currency: "BDT",
            amount: "0.01",
            display: "BDT 0.01",
          },
        }),
      }),
    ],
  ])(
    "rejects a malformed success envelope with INVALID_RESPONSE: %s",
    async (_label, payload) => {
      const fetchMock = vi.fn(async () => jsonResponse(payload, 201));
      vi.stubGlobal("fetch", fetchMock);

      const error = await initiatePayment(
        { appointmentId: APPOINTMENT_ID, idempotencyKey: "payment-attempt-1" },
        "patient-token",
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        status: 200,
        code: "INVALID_RESPONSE",
        message: "The CareSync API returned an unexpected response shape.",
      });
      expect((error as ApiError).details).toBeInstanceOf(Array);
    },
  );
});

describe("payment read wrappers", () => {
  it("gets and lists payments with validated identifiers and strict DTO parsing", async () => {
    const payment = paidPayment();
    const getFetch = vi.fn(async () =>
      jsonResponse({ success: true, data: { payment } }, 200),
    );
    vi.stubGlobal("fetch", getFetch);
    await expect(getPayment(PAYMENT_ID, "patient-token")).resolves.toEqual(
      payment,
    );
    expect(String(firstCall(getFetch)[0])).toBe(
      `http://localhost:5000/api/v1/payments/${PAYMENT_ID}`,
    );

    const listFetch = vi.fn(async () =>
      jsonResponse({ success: true, data: { items: [payment] } }, 200),
    );
    vi.stubGlobal("fetch", listFetch);
    await expect(
      listPaymentsForAppointment(APPOINTMENT_ID, "patient-token"),
    ).resolves.toEqual([payment]);
    expect(String(firstCall(listFetch)[0])).toBe(
      `http://localhost:5000/api/v1/payments/appointments/${APPOINTMENT_ID}`,
    );
  });

  it("loads one paginated patient payment-history page from /payments/me", async () => {
    const payment = paidPayment();
    const pagination = {
      page: 2,
      limit: 10,
      totalItems: 15,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    };
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        { success: true, data: { items: [payment], pagination } },
        200,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    const result = await listMyPayments(
      { page: 2, limit: 10 },
      "patient-token",
      { signal: controller.signal },
    );

    expect(result).toEqual({ items: [payment], pagination });
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe(
      "http://localhost:5000/api/v1/payments/me?page=2&limit=10",
    );
    expect(init).toMatchObject({ method: "GET", cache: "no-store" });
    expect(init?.signal).toBe(controller.signal);
    expect(headersOf(init).authorization).toBe("Bearer patient-token");
  });

  it("rejects malformed identifiers before fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const operation of [
      () => getPayment("payment", "patient-token"),
      () => listPaymentsForAppointment("appointment", "patient-token"),
    ]) {
      const error = await operation().catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Request validation failed.",
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["a loose payment id", pendingPayment({ id: "payment" })],
    ["a malformed timestamp", pendingPayment({ createdAt: "yesterday" })],
    [
      "an inconsistent paid projection",
      pendingPayment({ status: "paid", settlementStatus: "unpaid" }),
    ],
    [
      "a mismatched refunded amount",
      pendingPayment({
        refundedAmountPoisha: 100,
        refundedAmount: {
          poisha: 0,
          currency: "BDT",
          amount: "0",
          display: "BDT 0",
        },
      }),
    ],
  ])(
    "rejects a malformed payment record with INVALID_RESPONSE: %s",
    async (_label, payment) => {
      const fetchMock = vi.fn(async () =>
        jsonResponse({ success: true, data: { payment } }, 200),
      );
      vi.stubGlobal("fetch", fetchMock);

      const error = await getPayment(PAYMENT_ID, "patient-token").catch(
        (caught: unknown) => caught,
      );
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        status: 200,
        code: "INVALID_RESPONSE",
        message: "The CareSync API returned an unexpected response shape.",
      });
    },
  );
});

describe("isTrustedStripeCheckoutUrl", () => {
  it("accepts only HTTPS Stripe Checkout URLs", () => {
    expect(
      isTrustedStripeCheckoutUrl(
        "https://checkout.stripe.com/c/pay/cs_test_abc123?prefilled_email=a%40b.test",
      ),
    ).toBe(true);
    expect(
      isTrustedStripeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_live_abc123"),
    ).toBe(true);

    for (const unsafe of [
      null,
      undefined,
      42,
      "",
      ` https://checkout.stripe.com/c/pay/${SESSION_ID}`,
      `https://checkout.stripe.com/c/pay/${SESSION_ID} `,
      `http://checkout.stripe.com/c/pay/${SESSION_ID}`,
      `https://user:pass@checkout.stripe.com/c/pay/${SESSION_ID}`,
      `https://checkout.stripe.com:8443/c/pay/${SESSION_ID}`,
      `https://checkout.stripe.com.evil.test/c/pay/${SESSION_ID}`,
      `https://sub.checkout.stripe.com/c/pay/${SESSION_ID}`,
      `https://evil.test/?next=https://checkout.stripe.com/c/pay/${SESSION_ID}`,
      "javascript:alert(1)",
      "data:text/html,hi",
      "https://checkout.stripe.com/",
      `https://checkout.stripe.com/c/pay/${SESSION_ID}\n`,
    ]) {
      expect(isTrustedStripeCheckoutUrl(unsafe)).toBe(false);
    }
  });
});
