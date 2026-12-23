import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  fetchPublicSlots: vi.fn(),
  createAppointment: vi.fn(),
  initiatePayment: vi.fn(),
  getAccessToken: vi.fn(),
  getAuthGeneration: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => mocks,
}));

vi.mock("@/lib/api/slots", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/slots")>();
  return {
    ...actual,
    fetchPublicSlots: (...args: unknown[]) =>
      mocks.fetchPublicSlots(...args),
  };
});

vi.mock("@/lib/api/appointments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/appointments")>();
  return {
    ...actual,
    createAppointment: (...args: unknown[]) =>
      mocks.createAppointment(...args),
  };
});

vi.mock("@/lib/api/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/payments")>();
  return {
    ...actual,
    initiatePayment: (...args: unknown[]) =>
      mocks.initiatePayment(...args),
  };
});

import { SlotPicker } from "@/features/appointments/components/slot-picker";
import type {
  AppointmentDto,
  CreateAppointmentInput,
} from "@/lib/api/appointments";
import { ApiError } from "@/lib/api/client";
import type { OperatorListItem } from "@/lib/api/discovery";
import type { PublicSlot, PublicSlotListResult } from "@/lib/api/slots";
import { createBookingIdempotencyKey } from "@/lib/booking/idempotency-key";
import { formatDateTime } from "@/lib/format";

const OPERATOR_ID = "680000000000000000000401";
const DEPARTMENT_ID = "670000000000000000000001";
const CLINIC_A_ID = "670000000000000000000101";
const CLINIC_B_ID = "670000000000000000000102";
const SLOT_A_ID = "680000000000000000000501";
const SLOT_B_ID = "680000000000000000000502";
const APPOINTMENT_ID = "690000000000000000000901";
const PATIENT_ID = "670000000000000000000777";
const HOLD_EXPIRES_AT = "2026-08-01T10:10:00.000Z";

const CLINIC_A = {
  id: CLINIC_A_ID,
  name: "City Clinic",
  slug: "city-clinic",
  city: "Dhaka",
  address: "1 Example Road",
};

const CLINIC_B = {
  id: CLINIC_B_ID,
  name: "Lakeside Clinic",
  slug: "lakeside-clinic",
  city: "Dhaka",
  address: "2 Example Road",
};

const OPERATOR: OperatorListItem = {
  id: OPERATOR_ID,
  name: "Dr. Synthetic Specialist",
  qualifications: ["MBBS"],
  directoryRecordType: "demo",
  specialties: [],
  department: {
    id: DEPARTMENT_ID,
    name: "Cardiology",
    slug: "cardiology",
  },
  clinics: [CLINIC_A, CLINIC_B],
  availableFeeRange: null,
};

const SLOT_A: PublicSlot = {
  id: SLOT_A_ID,
  operatorId: OPERATOR_ID,
  clinicId: CLINIC_A_ID,
  departmentId: DEPARTMENT_ID,
  mode: "online",
  status: "available",
  startsAt: "2026-08-03T03:00:00.000Z",
  endsAt: "2026-08-03T03:30:00.000Z",
  startsAtDhaka: "2026-08-03T09:00:00+06:00",
  endsAtDhaka: "2026-08-03T09:30:00+06:00",
  dateDhaka: "2026-08-03",
  timezone: "Asia/Dhaka",
  feePoisha: 150_000,
  fee: {
    poisha: 150_000,
    currency: "BDT",
    amount: "1500.00",
    display: "৳1,500",
  },
};

const SLOT_B: PublicSlot = {
  id: SLOT_B_ID,
  operatorId: OPERATOR_ID,
  clinicId: CLINIC_B_ID,
  departmentId: DEPARTMENT_ID,
  mode: "in_person",
  status: "available",
  startsAt: "2026-08-03T04:00:00.000Z",
  endsAt: "2026-08-03T04:30:00.000Z",
  startsAtDhaka: "2026-08-03T10:00:00+06:00",
  endsAtDhaka: "2026-08-03T10:30:00+06:00",
  dateDhaka: "2026-08-03",
  timezone: "Asia/Dhaka",
  feePoisha: 200_000,
  fee: {
    poisha: 200_000,
    currency: "BDT",
    amount: "2000.00",
    display: "৳2,000",
  },
};

function listResult(items: PublicSlot[]): PublicSlotListResult {
  const totalItems = items.length;
  return {
    items,
    pagination: {
      page: 1,
      limit: 50,
      totalItems,
      totalPages: totalItems === 0 ? 0 : 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  };
}

function appointmentFixture(
  overrides: Partial<AppointmentDto> = {},
): AppointmentDto {
  return {
    id: APPOINTMENT_ID,
    patientId: PATIENT_ID,
    operatorId: OPERATOR_ID,
    clinicId: CLINIC_A_ID,
    departmentId: DEPARTMENT_ID,
    slotId: SLOT_A_ID,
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
      display: "৳1,500",
    },
    holdExpiresAt: HOLD_EXPIRES_AT,
    holdExpiresAtDhaka: "2026-08-01T16:10:00+06:00",
    createdAt: "2026-08-01T10:00:00.000Z",
    updatedAt: "2026-08-01T10:00:00.000Z",
    ...overrides,
  };
}

const PAY_AT_CLINIC_APPOINTMENT = appointmentFixture({
  bookingType: "pay_at_clinic",
  holdExpiresAt: undefined,
  holdExpiresAtDhaka: undefined,
});

const ONLINE_APPOINTMENT = appointmentFixture();

function appointmentWithoutHold(): AppointmentDto {
  const appointment = { ...ONLINE_APPOINTMENT };
  delete appointment.holdExpiresAt;
  delete appointment.holdExpiresAtDhaka;
  return appointment;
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

function createCallInput(index: number): CreateAppointmentInput {
  const call = mocks.createAppointment.mock.calls[index] as
    | [CreateAppointmentInput, string]
    | undefined;
  if (!call) {
    throw new Error(`Expected createAppointment call ${index}.`);
  }
  return call[0];
}

function createCallToken(index: number): string {
  const call = mocks.createAppointment.mock.calls[index] as
    | [CreateAppointmentInput, string]
    | undefined;
  if (!call) {
    throw new Error(`Expected createAppointment call ${index}.`);
  }
  return call[1];
}

function networkError(): ApiError {
  return new ApiError(
    0,
    "NETWORK_ERROR",
    "Unable to reach the CareSync API. Please check your connection and try again.",
  );
}

async function renderAndSelectFirstSlot(
  user: ReturnType<typeof userEvent.setup>,
) {
  const view = render(<SlotPicker operator={OPERATOR} enableBooking />);
  await user.click(
    await screen.findByRole("button", { name: /Start 09:00 End 09:30/ }),
  );
  await screen.findByRole("heading", { name: "Complete your booking" });
  return view;
}

beforeEach(() => {
  mocks.fetchPublicSlots.mockReset();
  mocks.createAppointment.mockReset();
  mocks.initiatePayment.mockReset();
  mocks.getAccessToken.mockReset();
  mocks.getAuthGeneration.mockReset();
  mocks.refresh.mockReset();
  mocks.fetchPublicSlots.mockResolvedValue(listResult([SLOT_A, SLOT_B]));
  mocks.getAccessToken.mockReturnValue("patient-token");
  mocks.getAuthGeneration.mockReturnValue(1);
  mocks.refresh.mockResolvedValue(null);
});

describe("booking submission flow", () => {
  it("requires an explicit payment method and exposes only stripe and pay_at_clinic", async () => {
    const user = userEvent.setup();
    await renderAndSelectFirstSlot(user);

    const submit = screen.getByRole("button", { name: "Book appointment" });
    expect(submit).toBeDisabled();
    expect(
      screen.getByText("Choose a payment method to continue."),
    ).toBeInTheDocument();

    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios).toHaveLength(2);
    expect(radios.map((radio) => radio.value)).toEqual([
      "stripe",
      "pay_at_clinic",
    ]);
    expect(
      screen.queryByRole("radio", { name: /sslcommerz/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/sslcommerz/i)).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    expect(submit).toBeEnabled();
    expect(
      screen.queryByText("Choose a payment method to continue."),
    ).not.toBeInTheDocument();
  });

  it("submits pay_at_clinic once with only booking fields, shows loading, prevents duplicate submits, and confirms without inventing a hold expiry", async () => {
    const user = userEvent.setup();
    const pending = deferred<AppointmentDto>();
    mocks.createAppointment.mockReturnValueOnce(pending.promise);

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    const submit = screen.getByRole("button", { name: "Book appointment" });
    fireEvent.click(submit);

    const loadingButton = await screen.findByRole("button", {
      name: "Booking appointment…",
    });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute("aria-busy", "true");

    const form = submit.closest("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form as HTMLFormElement);
    fireEvent.click(loadingButton);
    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);

    const input = createCallInput(0);
    expect(input).toEqual({
      slotId: SLOT_A_ID,
      paymentMethod: "pay_at_clinic",
      idempotencyKey: expect.stringMatching(/^[A-Za-z0-9._:-]{1,128}$/),
    });
    expect(Object.keys(input).sort()).toEqual([
      "idempotencyKey",
      "paymentMethod",
      "slotId",
    ]);
    expect(createCallToken(0)).toBe("patient-token");

    await act(async () => {
      pending.resolve(PAY_AT_CLINIC_APPOINTMENT);
      await pending.promise;
    });

    expect(
      await screen.findByRole("heading", { name: "Appointment booked" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Pay the consultation fee at the clinic/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/hold expires/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View my appointments" }),
    ).toHaveAttribute("href", "/dashboard/patient/appointments");
    expect(
      screen.getByRole("button", { name: "Book another appointment" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Find an available slot" }),
    ).not.toBeInTheDocument();
    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);
  });

  it("shows booking created with payment pending, the Server-provided hold expiry, and an explicit Pay now action for stripe without auto-starting checkout", async () => {
    const user = userEvent.setup();
    mocks.createAppointment.mockResolvedValueOnce(ONLINE_APPOINTMENT);

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay online with Stripe/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    expect(
      await screen.findByRole("heading", {
        name: "Appointment created — payment pending",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No payment has been started yet/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Payment hold expires at/i)).toBeInTheDocument();
    const hold = screen.getByText(formatDateTime(HOLD_EXPIRES_AT));
    expect(hold.tagName).toBe("TIME");
    expect(hold).toHaveAttribute("dateTime", HOLD_EXPIRES_AT);
    expect(screen.getByRole("button", { name: "Pay now" })).toBeEnabled();
    expect(mocks.initiatePayment).not.toHaveBeenCalled();

    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);
    expect(createCallInput(0)).toEqual({
      slotId: SLOT_A_ID,
      paymentMethod: "stripe",
      idempotencyKey: expect.stringMatching(/^[A-Za-z0-9._:-]{1,128}$/),
    });
    expect(Object.keys(createCallInput(0)).sort()).toEqual([
      "idempotencyKey",
      "paymentMethod",
      "slotId",
    ]);
  });

  it("does not invent a hold expiry when the Server response omits it", async () => {
    const user = userEvent.setup();
    mocks.createAppointment.mockResolvedValueOnce(appointmentWithoutHold());

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay online with Stripe/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    expect(
      await screen.findByRole("heading", {
        name: "Appointment created — payment pending",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Payment hold expires/i)).not.toBeInTheDocument();
    expect(document.querySelector("time")).toBeNull();
  });

  it("reuses one idempotency key across rerenders and network-failure retries, and starts a new key after changing payment method", async () => {
    const user = userEvent.setup();
    mocks.createAppointment
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(ONLINE_APPOINTMENT);

    const view = await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    const firstAlert = await screen.findByRole("alert");
    expect(firstAlert).toHaveTextContent(/couldn't reach CareSync/i);
    expect(firstAlert).toHaveTextContent(/not confirmed/i);
    const firstKey = createCallInput(0).idempotencyKey;

    view.rerender(<SlotPicker operator={OPERATOR} enableBooking />);
    expect(screen.getByRole("radio", { name: /Pay at clinic/i })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    await waitFor(() =>
      expect(mocks.createAppointment).toHaveBeenCalledTimes(2),
    );
    await screen.findByRole("alert");
    expect(createCallInput(1)).toEqual({
      slotId: SLOT_A_ID,
      paymentMethod: "pay_at_clinic",
      idempotencyKey: firstKey,
    });

    await user.click(
      screen.getByRole("radio", { name: /Pay online with Stripe/i }),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    await waitFor(() =>
      expect(mocks.createAppointment).toHaveBeenCalledTimes(3),
    );
    await screen.findByRole("alert");
    const stripeKey = createCallInput(2).idempotencyKey;
    expect(stripeKey).not.toBe(firstKey);
    expect(createCallInput(2)).toEqual({
      slotId: SLOT_A_ID,
      paymentMethod: "stripe",
      idempotencyKey: stripeKey,
    });

    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    await waitFor(() =>
      expect(mocks.createAppointment).toHaveBeenCalledTimes(4),
    );
    expect(createCallInput(3)).toEqual({
      slotId: SLOT_A_ID,
      paymentMethod: "stripe",
      idempotencyKey: stripeKey,
    });
    expect(
      await screen.findByRole("heading", {
        name: "Appointment created — payment pending",
      }),
    ).toBeInTheDocument();
  });

  it("starts a new key and requires payment selection again when a different slot is chosen", async () => {
    const user = userEvent.setup();
    mocks.createAppointment
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(PAY_AT_CLINIC_APPOINTMENT);

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    await screen.findByRole("alert");
    const firstKey = createCallInput(0).idempotencyKey;

    await user.click(
      screen.getByRole("button", { name: /Start 10:00 End 10:30/ }),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Book appointment" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Choose a payment method to continue."),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    await waitFor(() =>
      expect(mocks.createAppointment).toHaveBeenCalledTimes(2),
    );
    const secondKey = createCallInput(1).idempotencyKey;
    expect(secondKey).not.toBe(firstKey);
    expect(createCallInput(1)).toEqual({
      slotId: SLOT_B_ID,
      paymentMethod: "pay_at_clinic",
      idempotencyKey: secondKey,
    });
    expect(
      await screen.findByRole("heading", { name: "Appointment booked" }),
    ).toBeInTheDocument();
  });

  it("clears a collided selection, refreshes slots, shows a conflict message, and never auto-submits another slot", async () => {
    const user = userEvent.setup();
    mocks.fetchPublicSlots
      .mockResolvedValueOnce(listResult([SLOT_A, SLOT_B]))
      .mockResolvedValueOnce(listResult([SLOT_B]));
    mocks.createAppointment.mockRejectedValueOnce(
      new ApiError(
        409,
        "SLOT_NOT_AVAILABLE",
        "The selected slot is not available for booking.",
      ),
    );

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      /This slot is no longer available for booking/i,
    );
    expect(alert).toHaveTextContent(/refreshed/i);
    await waitFor(() =>
      expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(2),
    );

    const replacement = await screen.findByRole("button", {
      name: /Start 10:00 End 10:30/,
    });
    expect(replacement).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.queryByRole("button", { name: /Start 09:00 End 09:30/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Selected slot")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Complete your booking" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/no longer available/i);
    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);

    await user.click(replacement);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Complete your booking" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Book appointment" }),
    ).toBeDisabled();
    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);
  });

  it("handles RESOURCE_NOT_FOUND as a stale selection and refreshes availability", async () => {
    const user = userEvent.setup();
    mocks.createAppointment.mockRejectedValueOnce(
      new ApiError(404, "RESOURCE_NOT_FOUND", "Resource not found."),
    );

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/could not be found/i);
    await waitFor(() =>
      expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(2),
    );
    expect(screen.queryByText("Selected slot")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Complete your booking" }),
    ).not.toBeInTheDocument();
    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);
  });

  it("keeps the selection on IDEMPOTENCY_CONFLICT and only rotates the key after an explicit new attempt", async () => {
    const user = userEvent.setup();
    mocks.createAppointment
      .mockRejectedValueOnce(
        new ApiError(
          409,
          "IDEMPOTENCY_CONFLICT",
          "The idempotency key was already used with different request input.",
        ),
      )
      .mockResolvedValueOnce(PAY_AT_CLINIC_APPOINTMENT);

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      /idempotency key was already used with different request input/i,
    );
    expect(screen.getByText("Selected slot")).toBeInTheDocument();
    const firstKey = createCallInput(0).idempotencyKey;
    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);

    const newAttempt = screen.getByRole("button", {
      name: "Start a new booking attempt",
    });
    expect(newAttempt).toBeInTheDocument();
    await user.click(newAttempt);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    ).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    await waitFor(() =>
      expect(mocks.createAppointment).toHaveBeenCalledTimes(2),
    );
    const secondKey = createCallInput(1).idempotencyKey;
    expect(secondKey).not.toBe(firstKey);
    expect(
      await screen.findByRole("heading", { name: "Appointment booked" }),
    ).toBeInTheDocument();
  });

  it("shows a session message for authentication errors after a failed refresh", async () => {
    const user = userEvent.setup();
    mocks.getAccessToken.mockReturnValue("expired-token");
    mocks.refresh.mockResolvedValue(null);
    mocks.createAppointment.mockRejectedValueOnce(
      new ApiError(401, "AUTH_INVALID_TOKEN", "The access token is invalid."),
    );

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Your session has expired/i);
    expect(alert).toHaveTextContent(/Sign in again/i);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.createAppointment).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Selected slot")).toBeInTheDocument();
  });

  it("handles validation and role errors clearly without starting a new attempt", async () => {
    const user = userEvent.setup();
    mocks.createAppointment
      .mockRejectedValueOnce(
        new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
          {
            path: "paymentMethod",
            code: "invalid_value",
            message: "Invalid payment method.",
          },
        ]),
      )
      .mockRejectedValueOnce(
        new ApiError(403, "AUTH_FORBIDDEN", "Forbidden."),
      );

    await renderAndSelectFirstSlot(user);
    await user.click(
      screen.getByRole("radio", { name: /Pay at clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Book appointment" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Request validation failed.",
    );
    const key = createCallInput(0).idempotencyKey;

    await user.click(screen.getByRole("button", { name: "Book appointment" }));
    await waitFor(() =>
      expect(mocks.createAppointment).toHaveBeenCalledTimes(2),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /not allowed to book this appointment/i,
    );
    expect(createCallInput(1).idempotencyKey).toBe(key);
    expect(screen.getByText("Selected slot")).toBeInTheDocument();
  });

  it("generates unique Server-compatible booking idempotency keys", () => {
    const keys = Array.from({ length: 5 }, () =>
      createBookingIdempotencyKey(),
    );
    expect(new Set(keys).size).toBe(5);
    for (const key of keys) {
      expect(key.length).toBeLessThanOrEqual(128);
      expect(key).toMatch(/^[A-Za-z0-9._:-]+$/);
    }
  });
});
