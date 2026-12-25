import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppointmentDto } from "@/lib/api/appointments";
import type { PaymentDto } from "@/lib/api/payments";

const mocks = vi.hoisted(() => ({
  getAppointment: vi.fn(),
  cancelAppointment: vi.fn(),
  fetchOperator: vi.fn(),
  listPayments: vi.fn(),
  initiatePayment: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/appointments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/appointments")>();
  return {
    ...actual,
    getMyAppointment: (...args: unknown[]) => mocks.getAppointment(...args),
    cancelMyAppointment: (...args: unknown[]) => mocks.cancelAppointment(...args),
  };
});

vi.mock("@/lib/api/discovery", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/discovery")>();
  return {
    ...actual,
    fetchOperator: (...args: unknown[]) => mocks.fetchOperator(...args),
  };
});

vi.mock("@/lib/api/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/payments")>();
  return {
    ...actual,
    listPaymentsForAppointment: (...args: unknown[]) =>
      mocks.listPayments(...args),
    initiatePayment: (...args: unknown[]) => mocks.initiatePayment(...args),
  };
});

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({
    user: {
      id: "680000000000000000000301",
      name: "Synthetic Patient",
      email: "patient@example.test",
      role: "patient",
    },
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { PatientAppointmentDetail } from "@/features/dashboard/patient/patient-appointment-detail";

const APPOINTMENT_ID = "680000000000000000000201";
const PATIENT_ID = "680000000000000000000301";

function appointment(overrides: Partial<AppointmentDto> = {}): AppointmentDto {
  return {
    id: APPOINTMENT_ID,
    patientId: PATIENT_ID,
    operatorId: "680000000000000000000401",
    clinicId: "680000000000000000000601",
    departmentId: "680000000000000000000701",
    slotId: "680000000000000000000801",
    mode: "online",
    status: "confirmed",
    attendance: "not_marked",
    bookingType: "online",
    startsAt: "2026-08-06T03:00:00.000Z",
    endsAt: "2026-08-06T03:30:00.000Z",
    startsAtDhaka: "2026-08-06 09:00 AM",
    endsAtDhaka: "2026-08-06 09:30 AM",
    dateDhaka: "2026-08-06",
    timezone: "Asia/Dhaka",
    consultationFeePoisha: 150_000,
    consultationFee: {
      poisha: 150_000,
      currency: "BDT",
      amount: "1,500",
      display: "BDT 1,500",
    },
    createdAt: "2026-07-20T10:00:00.000Z",
    updatedAt: "2026-07-20T10:00:00.000Z",
    ...overrides,
  };
}

function payment(overrides: Partial<PaymentDto> = {}): PaymentDto {
  return {
    id: "680000000000000000000101",
    appointmentId: APPOINTMENT_ID,
    bookingReference: APPOINTMENT_ID,
    patientId: PATIENT_ID,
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
    transactionId: "MN-SYNTHETIC-1",
    refundedAmountPoisha: 0,
    refundedAmount: {
      poisha: 0,
      currency: "BDT",
      amount: "0",
      display: "BDT 0",
    },
    createdAt: "2026-08-01T08:00:00.000Z",
    updatedAt: "2026-08-01T08:05:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  mocks.getAppointment.mockReset();
  mocks.cancelAppointment.mockReset();
  mocks.fetchOperator.mockReset();
  mocks.listPayments.mockReset();
  mocks.initiatePayment.mockReset();
  mocks.getAppointment.mockResolvedValue(appointment());
  mocks.fetchOperator.mockResolvedValue(null);
});

describe("patient appointment cancellation policy alignment", () => {
  it("blocks cancellation UI while a captured payment has an unrefunded balance", async () => {
    mocks.listPayments.mockResolvedValue([payment()]);
    render(<PatientAppointmentDetail appointmentId={APPOINTMENT_ID} />);

    expect(
      await screen.findByText("Refund required before cancellation"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/An administrator must complete the refund/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel appointment" }),
    ).not.toBeInTheDocument();
  });

  it("offers cancellation for confirmed appointments with only non-settled or fully refunded payments", async () => {
    mocks.listPayments.mockResolvedValue([
      payment({
        status: "refunded",
        refundedAmountPoisha: 150_000,
        refundedAmount: {
          poisha: 150_000,
          currency: "BDT",
          amount: "1,500",
          display: "BDT 1,500",
        },
      }),
      payment({
        id: "680000000000000000000102",
        status: "pending",
        settlementStatus: "unpaid",
        transactionId: null,
        amountPoisha: 150_000,
      }),
    ]);
    render(<PatientAppointmentDetail appointmentId={APPOINTMENT_ID} />);

    expect(
      await screen.findByText("Cancel this appointment"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cancel appointment" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Refund required before cancellation"),
    ).not.toBeInTheDocument();
  });
});
