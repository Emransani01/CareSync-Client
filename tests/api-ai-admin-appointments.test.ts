import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/client";
import { deleteMyAIConversation } from "@/lib/api/ai";
import {
  getAdminAppointment,
  listAdminAppointments,
  type AppointmentDto,
} from "@/lib/api/appointments";

const CONVERSATION_ID = "680000000000000000000501";
const APPOINTMENT_ID = "680000000000000000000201";

const APPOINTMENT: AppointmentDto = {
  id: APPOINTMENT_ID,
  patientId: "680000000000000000000301",
  operatorId: "680000000000000000000401",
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
  cancellationReason: "Synthetic reason",
  createdAt: "2026-07-20T10:00:00.000Z",
  updatedAt: "2026-07-20T10:00:00.000Z",
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function firstCall(
  fetchMock: { mock: { calls: unknown[][] } },
): [RequestInfo | URL, RequestInit?] {
  return (fetchMock.mock.calls[0] ?? []) as [RequestInfo | URL, RequestInit?];
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("deleteMyAIConversation API wrapper", () => {
  it("sends an authenticated DELETE and parses the deleted result", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: { conversationId: CONVERSATION_ID, deleted: true },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    const result = await deleteMyAIConversation(
      CONVERSATION_ID,
      "patient-token",
      { signal: controller.signal },
    );

    expect(result).toEqual({
      conversationId: CONVERSATION_ID,
      deleted: true,
    });
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe(
      `http://localhost:5000/api/v1/ai/conversations/${CONVERSATION_ID}`,
    );
    expect(init).toMatchObject({
      method: "DELETE",
      credentials: "omit",
      cache: "no-store",
    });
    expect((init?.headers as Record<string, string>).authorization).toBe(
      "Bearer patient-token",
    );
    expect(init?.body).toBeUndefined();
    expect(init?.signal).toBe(controller.signal);
  });

  it("surfaces the non-enumerating 404 envelope as ApiError", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          success: false,
          error: {
            code: "RESOURCE_NOT_FOUND",
            message: "Conversation not found.",
          },
        },
        404,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      deleteMyAIConversation(CONVERSATION_ID, "patient-token"),
    ).rejects.toMatchObject({
      status: 404,
      code: "RESOURCE_NOT_FOUND",
    });
    await expect(
      deleteMyAIConversation(CONVERSATION_ID, "patient-token"),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("admin appointment API wrappers", () => {
  it("lists admin appointments with encoded query parameters and pagination", async () => {
    const pagination = {
      page: 2,
      limit: 10,
      totalItems: 11,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    };
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: { items: [APPOINTMENT], pagination },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await listAdminAppointments(
      {
        status: "cancelled",
        patientId: APPOINTMENT.patientId,
        operatorId: APPOINTMENT.operatorId,
        clinicId: APPOINTMENT.clinicId,
        departmentId: APPOINTMENT.departmentId,
        date: "2026-08-06",
        page: 2,
        limit: 10,
        sort: "desc",
      },
      "admin-token",
    );

    expect(result).toEqual({ items: [APPOINTMENT], pagination });
    const [url, init] = firstCall(fetchMock);
    const parsedUrl = new URL(String(url));
    expect(parsedUrl.pathname).toBe("/api/v1/admin/appointments");
    expect(Object.fromEntries(parsedUrl.searchParams.entries())).toEqual({
      status: "cancelled",
      patientId: APPOINTMENT.patientId,
      operatorId: APPOINTMENT.operatorId,
      clinicId: APPOINTMENT.clinicId,
      departmentId: APPOINTMENT.departmentId,
      date: "2026-08-06",
      page: "2",
      limit: "10",
      sort: "desc",
    });
    expect(init?.method).toBe("GET");
    expect((init?.headers as Record<string, string>).authorization).toBe(
      "Bearer admin-token",
    );
  });

  it("fetches admin appointment detail with bearer auth and rejects unsafe payloads", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ success: true, data: { appointment: APPOINTMENT } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const appointment = await getAdminAppointment(
      APPOINTMENT_ID,
      "admin-token",
    );
    expect(appointment).toEqual(APPOINTMENT);
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe(
      `http://localhost:5000/api/v1/admin/appointments/${APPOINTMENT_ID}`,
    );
    expect(init?.method).toBe("GET");
    expect((init?.headers as Record<string, string>).authorization).toBe(
      "Bearer admin-token",
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          success: true,
          data: { appointment: { ...APPOINTMENT, ownerToken: "leak" } },
        }),
      ),
    );
    // Unknown fields are stripped by the DTO schema, never rendered.
    const stripped = await getAdminAppointment(
      APPOINTMENT_ID,
      "admin-token",
    );
    expect("ownerToken" in stripped).toBe(false);
  });
});
