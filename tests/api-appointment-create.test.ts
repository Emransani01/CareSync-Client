import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createAppointment,
  type AppointmentDto,
  type BookingType,
  type CreateAppointmentInput,
} from "@/lib/api/appointments";
import { ApiError } from "@/lib/api/client";

const SLOT_ID = "680000000000000000000501";
const APPOINTMENT_ID = "690000000000000000000901";
const OPERATOR_ID = "680000000000000000000401";
const CLINIC_ID = "670000000000000000000101";
const DEPARTMENT_ID = "670000000000000000000001";
const PATIENT_ID = "670000000000000000000777";
const HOLD_EXPIRES_AT = "2026-08-01T10:10:00.000Z";

function appointmentFixture(
  bookingType: BookingType = "online",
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
    bookingType,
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
    ...(bookingType === "online"
      ? {
          holdExpiresAt: HOLD_EXPIRES_AT,
          holdExpiresAtDhaka: "2026-08-01T16:10:00+06:00",
        }
      : {}),
    createdAt: "2026-08-01T10:00:00.000Z",
    updatedAt: "2026-08-01T10:00:00.000Z",
  };
}

function jsonResponse(payload: unknown, status = 201): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function successResponse(appointment: AppointmentDto = appointmentFixture()) {
  return {
    success: true,
    data: { appointment },
  };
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

describe("createAppointment API wrapper", () => {
  it("sends the idempotency key in the Idempotency-Key header, not the JSON body, with bearer auth", async () => {
    const appointment = appointmentFixture("online");
    const fetchMock = vi.fn(async () => jsonResponse(successResponse(appointment)));
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    const result = await createAppointment(
      {
        slotId: ` ${SLOT_ID} `,
        paymentMethod: "stripe",
        idempotencyKey: "  booking:attempt-1  ",
      },
      "patient-token",
      { signal: controller.signal },
    );

    expect(result).toEqual(appointment);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe("http://localhost:5000/api/v1/appointments");
    expect(init).toMatchObject({
      method: "POST",
      credentials: "omit",
      cache: "no-store",
    });
    expect(init?.signal).toBe(controller.signal);

    const headers = headersOf(init);
    expect(headers.authorization).toBe("Bearer patient-token");
    expect(headers["content-type"]).toBe("application/json");
    expect(headerValue(headers, "idempotency-key")).toBe(
      "booking:attempt-1",
    );

    expect(init?.body).toBe(
      JSON.stringify({
        slotId: SLOT_ID,
        paymentMethod: "stripe",
      }),
    );
  });

  it("omits the Idempotency-Key header when absent and sends only the explicit booking fields", async () => {
    const appointment = appointmentFixture("pay_at_clinic");
    const fetchMock = vi.fn(async () => jsonResponse(successResponse(appointment)));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createAppointment(
      { slotId: SLOT_ID, paymentMethod: "pay_at_clinic" },
      "patient-token",
    );

    expect(result).toEqual(appointment);
    const [, init] = firstCall(fetchMock);
    expect(
      headerValue(headersOf(init), "idempotency-key"),
    ).toBeUndefined();
    expect(JSON.parse(String(init?.body))).toEqual({
      slotId: SLOT_ID,
      paymentMethod: "pay_at_clinic",
    });
  });

  it.each([
    [
      "a malformed slotId",
      { slotId: "not-an-id", paymentMethod: "pay_at_clinic" },
      "slotId",
    ],
    [
      "the legacy sslcommerz method",
      { slotId: SLOT_ID, paymentMethod: "sslcommerz" },
      "paymentMethod",
    ],
    [
      "an unsupported payment method",
      { slotId: SLOT_ID, paymentMethod: "cash" },
      "paymentMethod",
    ],
    [
      "a blank idempotencyKey",
      {
        slotId: SLOT_ID,
        paymentMethod: "stripe",
        idempotencyKey: "   ",
      },
      "idempotencyKey",
    ],
    [
      "an idempotencyKey with unsupported characters",
      {
        slotId: SLOT_ID,
        paymentMethod: "stripe",
        idempotencyKey: "bad key!",
      },
      "idempotencyKey",
    ],
    [
      "an idempotencyKey longer than 128 characters",
      {
        slotId: SLOT_ID,
        paymentMethod: "stripe",
        idempotencyKey: "a".repeat(129),
      },
      "idempotencyKey",
    ],
    [
      "extra client-computed fields",
      {
        slotId: SLOT_ID,
        paymentMethod: "pay_at_clinic",
        mode: "online",
        consultationFeePoisha: 1,
      },
      undefined,
    ],
  ])(
    "rejects %s before making a request",
    async (_label, input, expectedPath) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      const error = await createAppointment(
        input as unknown as CreateAppointmentInput,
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

  it("maps Server error envelopes for collision, missing resource, idempotency conflict, validation, auth, and role errors", async () => {
    const details = [
      {
        path: "paymentMethod",
        code: "invalid_value",
        message: "Invalid payment method.",
      },
    ];
    const cases = [
      [400, "VALIDATION_ERROR", "Request validation failed.", details],
      [401, "AUTH_REQUIRED", "Authentication is required.", undefined],
      [403, "AUTH_FORBIDDEN", "You do not have permission.", undefined],
      [404, "RESOURCE_NOT_FOUND", "Resource not found.", undefined],
      [
        409,
        "SLOT_NOT_AVAILABLE",
        "The selected slot is not available for booking.",
        undefined,
      ],
      [
        409,
        "IDEMPOTENCY_CONFLICT",
        "The idempotency key was already used with different request input.",
        undefined,
      ],
    ] as const;

    for (const [status, code, message, problemDetails] of cases) {
      const fetchMock = vi.fn(async () =>
        errorResponse(status, code, message, problemDetails),
      );
      vi.stubGlobal("fetch", fetchMock);

      const error = await createAppointment(
        {
          slotId: SLOT_ID,
          paymentMethod: "pay_at_clinic",
          idempotencyKey: "booking-attempt-1",
        },
        "patient-token",
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        status,
        code,
        message,
        ...(problemDetails ? { details: problemDetails } : {}),
      });
    }
  });

  it("rejects a malformed success envelope with INVALID_RESPONSE", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ success: true, data: { appointment: { id: APPOINTMENT_ID } } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const error = await createAppointment(
      {
        slotId: SLOT_ID,
        paymentMethod: "stripe",
        idempotencyKey: "booking-attempt-1",
      },
      "patient-token",
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 200,
      code: "INVALID_RESPONSE",
      message: "The CareSync API returned an unexpected response shape.",
    });
    expect((error as ApiError).details).toBeInstanceOf(Array);
  });

  it("maps network failures to ApiError(0, NETWORK_ERROR)", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);

    const error = await createAppointment(
      { slotId: SLOT_ID, paymentMethod: "stripe" },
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
});
