import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";

const mocks = vi.hoisted(() => ({
  getPayment: vi.fn(),
  search: "",
  pathname: "/payments/success",
  auth: {
    status: "authenticated" as "loading" | "authenticated" | "unauthenticated",
    user: null as null | { role: string },
    getAccessToken: vi.fn(),
    getAuthGeneration: vi.fn(),
    refresh: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("@/lib/api/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/payments")>();
  return {
    ...actual,
    getPayment: (...args: unknown[]) => mocks.getPayment(...args),
  };
});

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

import { PaymentResult } from "@/features/payments/payment-result";
import {
  clearCheckoutContext,
  storeCheckoutContext,
} from "@/features/payments/checkout-context";
import type { PaymentDto } from "@/lib/api/payments";
import { ApiError } from "@/lib/api/client";

const PAYMENT_ID = "680000000000000000000101";
const APPOINTMENT_ID = "680000000000000000000201";
const PATIENT_ID = "680000000000000000000301";
const OPERATOR_ID = "680000000000000000000401";
const SESSION_ID = "cs_test_expected";

function paymentFixture(overrides: Partial<PaymentDto> = {}): PaymentDto {
  const status = overrides.status ?? "pending";
  const paid =
    status === "paid" ||
    status === "partially_refunded" ||
    status === "refunded";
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
    settlementStatus: paid ? "paid" : "unpaid",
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
    status,
  };
}

function paidPayment(overrides: Partial<PaymentDto> = {}): PaymentDto {
  return paymentFixture({
    status: "paid",
    stripePaymentIntentId: "pi_test_abc123",
    paidAt: "2026-09-10T08:05:00.000Z",
    updatedAt: "2026-09-10T08:05:00.000Z",
    ...overrides,
  });
}

function storeContext(
  overrides: {
    paymentId?: string;
    appointmentId?: string;
    sessionId?: string;
  } = {},
) {
  storeCheckoutContext({
    paymentId: PAYMENT_ID,
    appointmentId: APPOINTMENT_ID,
    sessionId: SESSION_ID,
    ...overrides,
  });
}

beforeEach(() => {
  mocks.getPayment.mockReset();
  mocks.search = `session_id=${SESSION_ID}`;
  mocks.pathname = "/payments/success";
  mocks.auth.status = "authenticated";
  mocks.auth.user = { role: "patient" };
  mocks.auth.getAccessToken.mockReset();
  mocks.auth.getAuthGeneration.mockReset();
  mocks.auth.refresh.mockReset();
  mocks.auth.getAccessToken.mockReturnValue("patient-token");
  mocks.auth.getAuthGeneration.mockReturnValue(1);
  mocks.auth.refresh.mockResolvedValue(null);
  vi.mocked(toast.success).mockClear();
  clearCheckoutContext();
});

describe("PaymentResult return handling", () => {
  it("shows a sign-in prompt for unauthenticated visitors and never treats URL success flags as proof", () => {
    storeContext();
    mocks.auth.status = "unauthenticated";
    mocks.auth.user = null;
    mocks.search = `session_id=${SESSION_ID}&success=true&paid=true&redirect_status=succeeded`;

    render(<PaymentResult kind="success" />);

    expect(
      screen.getByRole("heading", { name: "Sign in to verify this payment" }),
    ).toBeInTheDocument();
    expect(mocks.getPayment).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("heading", { name: /Payment verified/i }),
    ).not.toBeInTheDocument();
    const signIn = screen.getByRole("link", { name: "Sign in" });
    expect(signIn.getAttribute("href")).toMatch(/^\/login\?next=/);
    expect(screen.queryByText("BDT 1,500")).not.toBeInTheDocument();
  });

  it("waits for auth restoration before deciding the checkout context is missing", () => {
    mocks.auth.status = "loading";
    mocks.auth.user = null;

    render(<PaymentResult kind="success" />);

    expect(
      screen.getByText(/Restoring your secure session/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "We could not identify this checkout",
      }),
    ).not.toBeInTheDocument();
    expect(mocks.getPayment).not.toHaveBeenCalled();
  });

  it("does not guess a payment when this tab has no stored checkout, even with payment-like query parameters", () => {
    mocks.search = `session_id=${SESSION_ID}&success=true&paid=true&paymentId=${PAYMENT_ID}&appointmentId=${APPOINTMENT_ID}`;

    render(<PaymentResult kind="success" />);

    expect(
      screen.getByRole("heading", {
        name: "We could not identify this checkout",
      }),
    ).toBeInTheDocument();
    expect(mocks.getPayment).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("heading", { name: /Payment verified/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "My appointments" }),
    ).toHaveAttribute("href", "/dashboard/patient/appointments");
  });

  it("rejects a return link whose Stripe session differs from the stored checkout", () => {
    storeContext();
    mocks.search = "session_id=cs_test_other&success=true";

    render(<PaymentResult kind="success" />);

    expect(
      screen.getByRole("heading", {
        name: "This payment link does not match your checkout",
      }),
    ).toBeInTheDocument();
    expect(mocks.getPayment).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("link", { name: "View appointment" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["admin", "/dashboard/admin"],
    ["operator", "/dashboard/operator"],
  ])(
    "blocks %s accounts from reading patient payment status",
    (role, dashboardHref) => {
      storeContext();
      mocks.auth.user = { role };

      render(<PaymentResult kind="success" />);

      expect(
        screen.getByRole("heading", {
          name: "Use a patient account to verify this payment",
        }),
      ).toBeInTheDocument();
      expect(mocks.getPayment).not.toHaveBeenCalled();
      expect(
        screen.queryByRole("heading", { name: /Payment verified/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Go to your dashboard" }),
      ).toHaveAttribute("href", dashboardHref);
      expect(
        screen.queryByRole("link", { name: "View appointment" }),
      ).not.toBeInTheDocument();
    },
  );

  it("keeps a success return pending when the Server has not confirmed payment, then shows paid only after re-checking Server data", async () => {
    storeContext();
    mocks.search = `session_id=${SESSION_ID}&success=true&paid=true`;
    const pending = paymentFixture();
    const paid = paidPayment();
    mocks.getPayment
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce(paid);

    render(<PaymentResult kind="success" />);

    expect(
      await screen.findByRole("heading", {
        name: "Payment awaiting verification",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Verified Server status"),
    ).toBeInTheDocument();
    expect(screen.getByText("pending")).toBeInTheDocument();
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Payment verified" }),
    ).not.toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();

    expect(mocks.getPayment).toHaveBeenCalledTimes(1);
    expect(mocks.getPayment.mock.calls[0][0]).toBe(PAYMENT_ID);
    expect(mocks.getPayment.mock.calls[0][1]).toBe("patient-token");

    fireEvent.click(screen.getByRole("button", { name: "Check again" }));

    expect(
      await screen.findByRole("heading", { name: "Payment verified" }),
    ).toBeInTheDocument();
    expect(screen.getByText("paid")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("BDT 1,500")).toBeInTheDocument();
    expect(screen.getByText("MN1234567890ABCDEF")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View appointment" }),
    ).toHaveAttribute(
      "href",
      `/dashboard/patient/appointments/${APPOINTMENT_ID}`,
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Payment verified"),
    );
    expect(mocks.getPayment).toHaveBeenCalledTimes(2);
  });

  it("shows verified paid data even on the cancel return when the Server reports payment as paid", async () => {
    storeContext();
    mocks.pathname = "/payments/cancel";
    mocks.search = "";
    mocks.getPayment.mockResolvedValueOnce(paidPayment());

    render(<PaymentResult kind="cancel" />);

    expect(
      await screen.findByRole("heading", { name: "Payment verified" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(
      screen.getByText(/Paid at /i),
    ).toBeInTheDocument();
  });

  it("shows pending cancel-return state without claiming payment", async () => {
    storeContext();
    mocks.pathname = "/payments/cancel";
    mocks.search = "";
    mocks.getPayment.mockResolvedValueOnce(paymentFixture());

    render(<PaymentResult kind="cancel" />);

    expect(
      await screen.findByRole("heading", { name: "Checkout not completed" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Payment verified/i }),
    ).not.toBeInTheDocument();
  });

  it("shows the Server-reported failed state without marking paid", async () => {
    storeContext();
    mocks.getPayment.mockResolvedValueOnce(
      paymentFixture({
        status: "failed",
        failedAt: "2026-09-10T08:04:00.000Z",
      }),
    );

    render(<PaymentResult kind="fail" />);

    expect(
      await screen.findByRole("heading", { name: "Payment failed" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Try payment again" }),
    ).toHaveAttribute(
      "href",
      `/dashboard/patient/appointments/${APPOINTMENT_ID}`,
    );
    expect(
      screen.queryByRole("heading", { name: /Payment verified/i }),
    ).not.toBeInTheDocument();
  });

  it("shows the Server-reported cancelled/expired state without marking paid", async () => {
    storeContext();
    mocks.getPayment.mockResolvedValueOnce(
      paymentFixture({ status: "cancelled" }),
    );

    render(<PaymentResult kind="success" />);

    expect(
      await screen.findByRole("heading", {
        name: "Checkout expired or cancelled",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start a new checkout" }),
    ).toHaveAttribute(
      "href",
      `/dashboard/patient/appointments/${APPOINTMENT_ID}`,
    );
  });

  it("protects against cross-patient access by presenting a not-found state with no appointment link or payment details", async () => {
    storeContext();
    mocks.getPayment.mockRejectedValueOnce(
      new ApiError(
        404,
        "RESOURCE_NOT_FOUND",
        "The requested resource was not found.",
      ),
    );

    render(<PaymentResult kind="success" />);

    expect(
      await screen.findByRole("heading", {
        name: "Payment not found for this account",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(
      screen.queryByRole("link", { name: "View appointment" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("BDT 1,500")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Payment verified/i }),
    ).not.toBeInTheDocument();
    expect(mocks.getPayment.mock.calls[0][0]).toBe(PAYMENT_ID);
  });

  it("shows a sign-in prompt when the stored session expires and refresh fails", async () => {
    storeContext();
    mocks.getPayment.mockRejectedValueOnce(
      new ApiError(401, "AUTH_INVALID_TOKEN", "The access token is invalid."),
    );
    mocks.auth.refresh.mockResolvedValueOnce(null);

    render(<PaymentResult kind="success" />);

    expect(
      await screen.findByRole("heading", {
        name: "Sign in to verify this payment",
      }),
    ).toBeInTheDocument();
    expect(mocks.auth.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.getPayment).toHaveBeenCalledTimes(1);
    const signIn = screen.getByRole("link", { name: "Sign in" });
    expect(signIn.getAttribute("href")).toContain(
      encodeURIComponent("/payments/success"),
    );
    expect(
      screen.queryByRole("link", { name: "View appointment" }),
    ).not.toBeInTheDocument();
  });

  it("recovers from a transient verification error when the patient retries", async () => {
    storeContext();
    mocks.getPayment
      .mockRejectedValueOnce(
        new ApiError(
          0,
          "NETWORK_ERROR",
          "Unable to reach the CareSync API. Please check your connection and try again.",
        ),
      )
      .mockResolvedValueOnce(paidPayment());

    render(<PaymentResult kind="success" />);

    expect(
      await screen.findByRole("heading", {
        name: "We could not verify this payment",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Unable to reach the CareSync API/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "View appointment" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Payment verified" }),
    ).toBeInTheDocument();
    expect(mocks.getPayment).toHaveBeenCalledTimes(2);
  });

  it("rejects a Server payment record that belongs to a different appointment than the stored checkout", async () => {
    storeContext();
    mocks.getPayment.mockResolvedValueOnce(
      paidPayment({
        appointmentId: "680000000000000000000999",
        bookingReference: "680000000000000000000999",
      }),
    );

    render(<PaymentResult kind="success" />);

    expect(
      await screen.findByRole("heading", {
        name: "This payment reference does not match your stored checkout",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Payment verified/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "View appointment" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("BDT 1,500")).not.toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("automatically re-checks pending Server status on a timer and stops polling once paid", async () => {
    storeContext();
    mocks.getPayment
      .mockResolvedValueOnce(paymentFixture())
      .mockResolvedValueOnce(paidPayment());

    vi.useFakeTimers();
    try {
      render(<PaymentResult kind="success" />);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(
        screen.getByRole("heading", { name: "Payment awaiting verification" }),
      ).toBeInTheDocument();
      expect(mocks.getPayment).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(
        screen.getByRole("heading", { name: "Payment verified" }),
      ).toBeInTheDocument();
      expect(mocks.getPayment).toHaveBeenCalledTimes(2);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(15000);
      });
      expect(mocks.getPayment).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows an honest error for a malformed Server response without assuming a status", async () => {
    storeContext();
    mocks.getPayment.mockRejectedValueOnce(
      new ApiError(
        200,
        "INVALID_RESPONSE",
        "The CareSync API returned an unexpected response shape.",
      ),
    );

    render(<PaymentResult kind="success" />);

    expect(
      await screen.findByRole("heading", {
        name: "We could not verify this payment",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/unexpected payment record\. No payment status was assumed/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Payment verified/i }),
    ).not.toBeInTheDocument();
    expect(mocks.getPayment).toHaveBeenCalledTimes(1);
  });
});
