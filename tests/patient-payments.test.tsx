import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppointmentDto } from "@/lib/api/appointments";
import type { PaymentDto } from "@/lib/api/payments";
import type { PatientPaymentHistoryPage } from "@/features/dashboard/patient/patient-data";

const mocks = vi.hoisted(() => ({
  loadPage: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/features/dashboard/patient/patient-data", () => ({
  loadPatientPaymentHistoryPage: (...args: unknown[]) => mocks.loadPage(...args),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({
    user: { name: "Synthetic Patient", email: "patient@example.test" },
  }),
}));

import { PatientPayments } from "@/features/dashboard/patient/patient-payments";

function payment(overrides: Partial<PaymentDto> = {}): PaymentDto {
  return {
    id: "680000000000000000000101",
    appointmentId: "680000000000000000000201",
    bookingReference: "680000000000000000000201",
    patientId: "680000000000000000000301",
    operatorId: "680000000000000000000401",
    amountPoisha: 150_000,
    amount: {
      poisha: 150_000,
      currency: "BDT",
      amount: "1,500",
      display: "BDT 1,500",
    },
    currency: "BDT",
    method: "stripe",
    status: "paid",
    settlementStatus: "paid",
    tranId: "MN-PATIENT-HISTORY-1",
    transactionId: "MN-PATIENT-HISTORY-1",
    stripePaymentIntentId: "pi_test_history_1",
    paidAt: "2026-09-10T08:05:00.000Z",
    refundedAmountPoisha: 0,
    refundedAmount: {
      poisha: 0,
      currency: "BDT",
      amount: "0",
      display: "BDT 0",
    },
    createdAt: "2026-09-10T08:00:00.000Z",
    updatedAt: "2026-09-10T08:05:00.000Z",
    ...overrides,
  };
}

function appointment(id: string): AppointmentDto {
  return {
    id,
    startsAtDhaka: "2026-09-10T14:00:00+06:00",
  } as AppointmentDto;
}

function page(
  items: PatientPaymentHistoryPage["items"],
  overrides: Partial<PatientPaymentHistoryPage["pagination"]> = {},
): PatientPaymentHistoryPage {
  return {
    items,
    pagination: {
      page: 1,
      limit: 10,
      totalItems: items.length,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
      ...overrides,
    },
  };
}

beforeEach(() => {
  mocks.loadPage.mockReset();
});

describe("patient payment history", () => {
  it("shows a loading state, then loads server-paginated pages", async () => {
    const firstPayment = payment();
    const secondPayment = payment({
      id: "680000000000000000000102",
      appointmentId: "680000000000000000000202",
      bookingReference: "680000000000000000000202",
      tranId: "MN-PATIENT-HISTORY-2",
      transactionId: "MN-PATIENT-HISTORY-2",
    });
    let resolveFirstPage:
      | ((value: PatientPaymentHistoryPage) => void)
      | undefined;
    mocks.loadPage
      .mockImplementationOnce(
        () =>
          new Promise<PatientPaymentHistoryPage>((resolve) => {
            resolveFirstPage = resolve;
          }),
      )
      .mockResolvedValueOnce(
        page([{ payment: secondPayment, appointment: appointment(secondPayment.appointmentId) }], {
          page: 2,
          totalItems: 11,
          totalPages: 2,
          hasNextPage: false,
          hasPreviousPage: true,
        }),
      );

    const user = userEvent.setup();
    render(<PatientPayments />);

    expect(screen.getByText(/loading your payments/i)).toBeInTheDocument();
    expect(mocks.loadPage).toHaveBeenCalledWith(
      1,
      10,
      "test-token",
      expect.any(AbortSignal),
    );

    resolveFirstPage?.(
      page(
        [{ payment: firstPayment, appointment: appointment(firstPayment.appointmentId) }],
        {
          totalItems: 11,
          totalPages: 2,
          hasNextPage: true,
        },
      ),
    );

    expect(await screen.findByText(firstPayment.transactionId!)).toBeInTheDocument();
    expect(screen.getByText(/page 1 of 2/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^next$/i }));

    expect(await screen.findByText(secondPayment.transactionId!)).toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.loadPage).toHaveBeenLastCalledWith(
        2,
        10,
        "test-token",
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByText(/page 2 of 2/i)).toBeInTheDocument();
  });

  it("shows an empty state when the patient has no payments", async () => {
    mocks.loadPage.mockResolvedValue(page([]));

    render(<PatientPayments />);

    expect(await screen.findByText("No payments yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^next$/i })).not.toBeInTheDocument();
  });

  it("shows an error state and retries the current page", async () => {
    const firstPayment = payment();
    mocks.loadPage
      .mockRejectedValueOnce(new Error("Payment feed unavailable"))
      .mockResolvedValueOnce(
        page([{ payment: firstPayment, appointment: appointment(firstPayment.appointmentId) }]),
      );

    const user = userEvent.setup();
    render(<PatientPayments />);

    expect(
      await screen.findByRole("heading", {
        name: "Payment history could not be loaded",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Payment feed unavailable")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /try again/i }));

    expect(await screen.findByText(firstPayment.transactionId!)).toBeInTheDocument();
    expect(mocks.loadPage).toHaveBeenCalledTimes(2);
  });
});
