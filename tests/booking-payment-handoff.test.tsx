import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  initiatePayment: vi.fn(),
  navigate: vi.fn(),
  getAccessToken: vi.fn(),
  getAuthGeneration: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => mocks,
}));

vi.mock("@/lib/api/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/payments")>();
  return {
    ...actual,
    initiatePayment: (...args: unknown[]) =>
      mocks.initiatePayment(...args),
  };
});

vi.mock("@/features/payments/stripe-handoff", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/payments/stripe-handoff")>();
  return {
    ...actual,
    navigateToStripeCheckout: (...args: unknown[]) =>
      mocks.navigate(...args),
  };
});

import { BookingConfirmation } from "@/features/appointments/components/booking-confirmation";
import { readCheckoutContext } from "@/features/payments/checkout-context";
import type { AppointmentDto } from "@/lib/api/appointments";
import type { PaymentDto, PaymentInitiation } from "@/lib/api/payments";
import { ApiError } from "@/lib/api/client";

const APPOINTMENT_ID = "690000000000000000000901";
const PATIENT_ID = "670000000000000000000777";
const OPERATOR_ID = "680000000000000000000401";
const CLINIC_ID = "670000000000000000000101";
const DEPARTMENT_ID = "670000000000000000000001";
const SLOT_ID = "680000000000000000000501";
const PAYMENT_ID = "680000000000000000000101";
const SESSION_ID = "cs_test_abc123";
const REDIRECT_URL = `https://checkout.stripe.com/c/pay/${SESSION_ID}`;
const HOLD_EXPIRES_AT = "2026-08-01T10:10:00.000Z";

function appointmentFixture(
  overrides: Partial<AppointmentDto> = {},
): AppointmentDto {
  return {
    id: APPOINTMENT_ID,
    patientId: PATIENT_ID,
    operatorId: OPERATOR_ID,
    clinicId: CLINIC_ID,
    departmentId: DEPARTMENT_ID,
    slotId: SLOT_ID,
    mode: "online",
    status: "pending",
    attendance: "not_marked",
    bookingType: "online",
    startsAt: "2026-08-03T03:00:00.000Z",
    endsAt: "2026-08-03T03:30:00.000Z",
    startsAtDhaka: "2026-08-03T09:00:00+06:00",
    endsAtDhaka: "2026-08-03T09:30:00+06:00",
    dateDhaka: "2026-08-03",
    timezone: "Asia/Dhaka",
    consultationFeePoisha: 150_000,
    consultationFee: {
      poisha: 150_000,
      currency: "BDT",
      amount: "1500.00",
      display: "BDT 1,500",
    },
    holdExpiresAt: HOLD_EXPIRES_AT,
    holdExpiresAtDhaka: "2026-08-01T16:10:00+06:00",
    createdAt: "2026-08-01T10:00:00.000Z",
    updatedAt: "2026-08-01T10:00:00.000Z",
    ...overrides,
  };
}

const ONLINE_APPOINTMENT = appointmentFixture();
const PAY_AT_CLINIC_APPOINTMENT = appointmentFixture({
  bookingType: "pay_at_clinic",
  holdExpiresAt: undefined,
  holdExpiresAtDhaka: undefined,
});

function paymentFixture(overrides: Partial<PaymentDto> = {}): PaymentDto {
  return {
    id: PAYMENT_ID,
    appointmentId: APPOINTMENT_ID,
    bookingReference: APPOINTMENT_ID,
    patientId: PATIENT_ID,
    operatorId: OPERATOR_ID,
    amountPoisha: 150_000,
    amount: {
      poisha: 150_000,
      currency: "BDT",
      amount: "1,500.00",
      display: "BDT 1,500",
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
    createdAt: "2026-08-01T10:00:00.000Z",
    updatedAt: "2026-08-01T10:00:00.000Z",
    ...overrides,
  };
}

function initiation(
  overrides: {
    payment?: PaymentDto;
    checkout?: PaymentInitiation["checkout"];
    reused?: boolean;
  } = {},
): PaymentInitiation {
  return {
    payment: overrides.payment ?? paymentFixture(),
    checkout:
      overrides.checkout === undefined
        ? {
            provider: "stripe",
            redirectUrl: REDIRECT_URL,
            sessionId: SESSION_ID,
          }
        : overrides.checkout,
    reused: overrides.reused ?? false,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function payNowButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: "Pay now" }) as HTMLButtonElement;
}

beforeEach(() => {
  mocks.initiatePayment.mockReset();
  mocks.navigate.mockReset();
  mocks.getAccessToken.mockReset();
  mocks.getAuthGeneration.mockReset();
  mocks.refresh.mockReset();
  mocks.getAccessToken.mockReturnValue("patient-token");
  mocks.getAuthGeneration.mockReturnValue(1);
  mocks.refresh.mockResolvedValue(null);
  window.sessionStorage.clear();
});

describe("BookingConfirmation Stripe payment handoff", () => {
  it("preserves pay-at-clinic confirmation and never starts a Stripe payment", () => {
    const onBookAnother = vi.fn();
    render(
      <BookingConfirmation
        appointment={PAY_AT_CLINIC_APPOINTMENT}
        onBookAnother={onBookAnother}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Appointment booked" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Pay the consultation fee at the clinic/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /pay now/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/stripe/i)).not.toBeInTheDocument();
    expect(mocks.initiatePayment).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Book another appointment" }),
    );
    expect(onBookAnother).toHaveBeenCalledTimes(1);
  });

  it("does not initiate payment on mount and hands off only after a validated Server response", async () => {
    const pending = deferred<PaymentInitiation>();
    mocks.initiatePayment.mockReturnValueOnce(pending.promise);

    render(
      <BookingConfirmation
        appointment={ONLINE_APPOINTMENT}
        onBookAnother={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Appointment created — payment pending",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(APPOINTMENT_ID)).toBeInTheDocument();
    expect(payNowButton()).toBeEnabled();
    expect(mocks.initiatePayment).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(readCheckoutContext()).toBeNull();

    const button = payNowButton();
    fireEvent.click(button);
    fireEvent.click(button);

    const loading = await screen.findByRole("button", {
      name: /Opening secure checkout/i,
    });
    expect(loading).toBeDisabled();
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(mocks.initiatePayment).toHaveBeenCalledTimes(1);
    const [input, token] = mocks.initiatePayment.mock.calls[0] as [
      { appointmentId: string; idempotencyKey: string },
      string,
    ];
    expect(token).toBe("patient-token");
    expect(input).toEqual({
      appointmentId: APPOINTMENT_ID,
      idempotencyKey: expect.stringMatching(/^payment-[A-Za-z0-9._:-]{1,120}$/),
    });
    expect(Object.keys(input).sort()).toEqual([
      "appointmentId",
      "idempotencyKey",
    ]);

    fireEvent.click(loading);
    expect(mocks.initiatePayment).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(readCheckoutContext()).toBeNull();

    const result = initiation();
    await act(async () => {
      pending.resolve(result);
      await pending.promise;
    });

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith(REDIRECT_URL),
    );
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    expect(readCheckoutContext()).toMatchObject({
      paymentId: PAYMENT_ID,
      appointmentId: APPOINTMENT_ID,
      sessionId: SESSION_ID,
    });
    expect(
      screen.getByRole("button", { name: /Opening secure checkout/i }),
    ).toBeDisabled();
  });

  it("shows an honest failure for network errors, retries with the same idempotency key, and navigates after retry success", async () => {
    mocks.initiatePayment
      .mockRejectedValueOnce(
        new ApiError(0, "NETWORK_ERROR", "Unable to reach the CareSync API."),
      )
      .mockResolvedValueOnce(initiation());

    render(
      <BookingConfirmation
        appointment={ONLINE_APPOINTMENT}
        onBookAnother={vi.fn()}
      />,
    );

    fireEvent.click(payNowButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/couldn't reach CareSync/i);
    expect(alert).toHaveTextContent(/payment page was not opened/i);
    expect(alert).toHaveTextContent(/same payment attempt/i);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(readCheckoutContext()).toBeNull();
    expect(payNowButton()).toBeEnabled();

    fireEvent.click(payNowButton());
    await waitFor(() =>
      expect(mocks.initiatePayment).toHaveBeenCalledTimes(2),
    );
    const firstKey = (
      mocks.initiatePayment.mock.calls[0] as [{ idempotencyKey: string }]
    )[0].idempotencyKey;
    const secondKey = (
      mocks.initiatePayment.mock.calls[1] as [{ idempotencyKey: string }]
    )[0].idempotencyKey;
    expect(secondKey).toBe(firstKey);
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith(REDIRECT_URL),
    );
  });

  it.each([
    [
      "gateway unavailable",
      new ApiError(
        502,
        "PAYMENT_GATEWAY_UNAVAILABLE",
        "The payment provider is temporarily unavailable. Please try again.",
      ),
      /temporarily unavailable/i,
    ],
    [
      "hold expired",
      new ApiError(
        409,
        "APPOINTMENT_HOLD_EXPIRED",
        "The online booking hold has expired.",
      ),
      /hold has expired.*book a new slot/i,
    ],
    [
      "payment not eligible",
      new ApiError(
        409,
        "PAYMENT_NOT_ELIGIBLE",
        "Only a pending online appointment within its hold window can be paid online.",
      ),
      /within its hold window can be paid online/i,
    ],
    [
      "expired session",
      new ApiError(401, "AUTH_INVALID_TOKEN", "The access token is invalid."),
      /session has expired/i,
    ],
    [
      "forbidden role",
      new ApiError(403, "AUTH_FORBIDDEN", "You do not have permission."),
      /not allowed to start a payment/i,
    ],
    [
      "missing or non-owned appointment",
      new ApiError(
        404,
        "RESOURCE_NOT_FOUND",
        "The requested resource was not found.",
      ),
      /no longer available in your account/i,
    ],
  ])(
    "shows honest guidance for %s without navigating or storing context",
    async (_label, error, expectedCopy) => {
      mocks.initiatePayment.mockRejectedValueOnce(error);

      render(
        <BookingConfirmation
          appointment={ONLINE_APPOINTMENT}
          onBookAnother={vi.fn()}
        />,
      );

      fireEvent.click(payNowButton());
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(expectedCopy);
      expect(mocks.navigate).not.toHaveBeenCalled();
      expect(readCheckoutContext()).toBeNull();
      expect(payNowButton()).toBeEnabled();
    },
  );

  it("starts a new payment attempt key only after IDEMPOTENCY_CONFLICT", async () => {
    mocks.initiatePayment
      .mockRejectedValueOnce(
        new ApiError(
          409,
          "IDEMPOTENCY_CONFLICT",
          "The idempotency key was already used with different request details.",
        ),
      )
      .mockResolvedValueOnce(initiation());

    render(
      <BookingConfirmation
        appointment={ONLINE_APPOINTMENT}
        onBookAnother={vi.fn()}
      />,
    );

    fireEvent.click(payNowButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/new payment attempt/i);
    expect(mocks.navigate).not.toHaveBeenCalled();

    fireEvent.click(payNowButton());
    await waitFor(() =>
      expect(mocks.initiatePayment).toHaveBeenCalledTimes(2),
    );
    const firstKey = (
      mocks.initiatePayment.mock.calls[0] as [{ idempotencyKey: string }]
    )[0].idempotencyKey;
    const secondKey = (
      mocks.initiatePayment.mock.calls[1] as [{ idempotencyKey: string }]
    )[0].idempotencyKey;
    expect(secondKey).not.toBe(firstKey);
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith(REDIRECT_URL),
    );
  });

  it.each([
    [
      "a checkout for another appointment",
      initiation({
        payment: paymentFixture({
          appointmentId: "680000000000000000000999",
          bookingReference: "680000000000000000000999",
        }),
      }),
      /does not match this appointment/i,
    ],
    [
      "an untrusted redirect URL",
      initiation({
        checkout: {
          provider: "stripe",
          redirectUrl: "https://evil.example.test/pay",
          sessionId: SESSION_ID,
        },
      }),
      /untrusted checkout link/i,
    ],
    [
      "a non-stripe checkout provider",
      initiation({
        checkout: {
          provider: "paypal",
          redirectUrl: REDIRECT_URL,
          sessionId: SESSION_ID,
        } as unknown as PaymentInitiation["checkout"],
      }),
      /untrusted checkout link/i,
    ],
  ])(
    "refuses to store or navigate for %s",
    async (_label, result, expectedCopy) => {
      mocks.initiatePayment.mockResolvedValueOnce(result);

      render(
        <BookingConfirmation
          appointment={ONLINE_APPOINTMENT}
          onBookAnother={vi.fn()}
        />,
      );

      fireEvent.click(payNowButton());
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(expectedCopy);
      expect(mocks.navigate).not.toHaveBeenCalled();
      expect(readCheckoutContext()).toBeNull();
      expect(payNowButton()).toBeEnabled();
    },
  );

  it("reports an already-completed payment without opening checkout", async () => {
    const paid = paymentFixture({
      status: "paid",
      settlementStatus: "paid",
      paidAt: "2026-08-01T10:05:00.000Z",
    });
    mocks.initiatePayment.mockResolvedValueOnce({
      payment: paid,
      reused: true,
    });

    render(
      <BookingConfirmation
        appointment={ONLINE_APPOINTMENT}
        onBookAnother={vi.fn()}
      />,
    );

    fireEvent.click(payNowButton());

    expect(
      await screen.findByText("Payment already completed"),
    ).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(readCheckoutContext()).toBeNull();
    expect(
      screen.queryByRole("button", { name: /pay now/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View appointment" }),
    ).toHaveAttribute(
      "href",
      `/dashboard/patient/appointments/${APPOINTMENT_ID}`,
    );
  });
});
