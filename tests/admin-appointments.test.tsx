import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppointmentDto } from "@/lib/api/appointments";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}));

vi.mock("@/lib/api/appointments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/appointments")>();
  return {
    ...actual,
    listAdminAppointments: (...args: unknown[]) => mocks.list(...args),
    getAdminAppointment: (...args: unknown[]) => mocks.get(...args),
  };
});

import { AdminAppointments } from "@/features/dashboard/admin/appointments/admin-appointments";

const APPOINTMENT_ID = "680000000000000000000201";
const PATIENT_ID = "680000000000000000000301";
const OPERATOR_ID = "680000000000000000000401";

function appointment(overrides: Partial<AppointmentDto> = {}): AppointmentDto {
  return {
    id: APPOINTMENT_ID,
    patientId: PATIENT_ID,
    operatorId: OPERATOR_ID,
    clinicId: "680000000000000000000601",
    departmentId: "680000000000000000000701",
    slotId: "680000000000000000000801",
    mode: "in_person",
    status: "cancelled",
    attendance: "not_marked",
    bookingType: "pay_at_clinic",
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
    cancellationReason: "Synthetic admin reason",
    createdAt: "2026-07-20T10:00:00.000Z",
    updatedAt: "2026-07-20T10:00:00.000Z",
    ...overrides,
  };
}

function page(items: AppointmentDto[], totalItems = items.length) {
  return {
    items,
    pagination: {
      page: 1,
      limit: 10,
      totalItems,
      totalPages: totalItems > items.length ? 2 : 1,
      hasNextPage: totalItems > items.length,
      hasPreviousPage: false,
    },
  };
}

beforeEach(() => {
  mocks.list.mockReset();
  mocks.get.mockReset();
  mocks.toastError.mockReset();
  mocks.list.mockResolvedValue(page([appointment()]));
  mocks.get.mockResolvedValue(appointment());
});

describe("admin appointment oversight", () => {
  it("loads the platform list and applies validated status/date/identity filters", async () => {
    const user = userEvent.setup();
    render(<AdminAppointments />);

    expect(await screen.findByText("2026-08-06 09:00 AM")).toBeInTheDocument();
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, limit: 10, sort: "desc" }),
      "test-token",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    await user.selectOptions(
      screen.getByLabelText("Status"),
      "confirmed",
    );
    await user.type(screen.getByLabelText("Date (Dhaka)"), "2026-08-03");
    await user.type(screen.getByLabelText("Patient ID"), PATIENT_ID);
    await user.type(screen.getByLabelText("Operator ID"), OPERATOR_ID);
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: "confirmed",
          date: "2026-08-03",
          patientId: PATIENT_ID,
          operatorId: OPERATOR_ID,
          page: 1,
          limit: 10,
          sort: "desc",
        }),
        "test-token",
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );

    await user.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, limit: 10, sort: "desc" }),
        "test-token",
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    const lastCall = mocks.list.mock.calls.at(-1)?.[0] as Record<
      string,
      unknown
    >;
    expect(lastCall.status).toBeUndefined();
    expect(lastCall.patientId).toBeUndefined();
    expect(lastCall.date).toBeUndefined();
  });

  it("rejects malformed identifiers client-side before calling the Server", async () => {
    const user = userEvent.setup();
    render(<AdminAppointments />);
    await screen.findByText("2026-08-06 09:00 AM");
    const callsBefore = mocks.list.mock.calls.length;

    await user.type(screen.getByLabelText("Patient ID"), "not-an-id");
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    expect(mocks.toastError).toHaveBeenCalledWith(
      "Patient ID must be a 24-character hex identifier.",
    );
    expect(mocks.list.mock.calls.length).toBe(callsBefore);
  });

  it("opens audited appointment detail with safe fields", async () => {
    const user = userEvent.setup();
    render(<AdminAppointments />);

    await user.click(
      await screen.findByRole("button", { name: "View details" }),
    );

    expect(await screen.findByText("Appointment details")).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith(APPOINTMENT_ID, "test-token");
    expect(
      screen.getByText("Cancellation reason: Synthetic admin reason"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ownerToken|stripe/i)).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Close appointment details" }),
    );
    expect(screen.queryByText("Appointment details")).not.toBeInTheDocument();
  });
});
