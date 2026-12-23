import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchPublicSlot,
  fetchPublicSlots,
  type PublicSlot,
  type PublicSlotListQuery,
} from "@/lib/api/slots";

const SLOT_ID = "680000000000000000000501";
const OPERATOR_ID = "680000000000000000000401";
const CLINIC_ID = "670000000000000000000101";
const DEPARTMENT_ID = "670000000000000000000001";

const PUBLIC_SLOT: PublicSlot = {
  id: SLOT_ID,
  operatorId: OPERATOR_ID,
  clinicId: CLINIC_ID,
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

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function listResponse(items: PublicSlot[] = [PUBLIC_SLOT]) {
  return {
    success: true,
    data: {
      items,
      pagination: {
        page: 1,
        limit: 50,
        totalItems: items.length,
        totalPages: items.length === 0 ? 0 : 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    },
  };
}

function firstCall(
  fetchMock: { mock: { calls: unknown[][] } },
): [RequestInfo | URL, RequestInit?] {
  return (fetchMock.mock.calls[0] ?? []) as [RequestInfo | URL, RequestInit?];
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("public slot list API wrapper", () => {
  it("requests GET /slots and validates the public list response", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(listResponse()));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchPublicSlots();

    expect(result.items).toEqual([PUBLIC_SLOT]);
    expect(result.pagination).toEqual({
      page: 1,
      limit: 50,
      totalItems: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe("http://localhost:5000/api/v1/slots");
    expect(init).toMatchObject({ method: "GET", credentials: "omit" });
    expect(init?.body).toBeUndefined();
    expect(
      (init?.headers as Record<string, string> | undefined)?.authorization,
    ).toBeUndefined();
  });

  it("serializes supported filter, date, and pagination query parameters", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(listResponse()));
    vi.stubGlobal("fetch", fetchMock);

    await fetchPublicSlots({
      operatorId: ` ${OPERATOR_ID} `,
      clinicId: CLINIC_ID,
      departmentId: DEPARTMENT_ID,
      mode: "in_person",
      date: "2026-08-03",
      page: 2,
      limit: 50,
    });

    const [url] = firstCall(fetchMock);
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/api/v1/slots");
    expect(parsed.searchParams.get("operatorId")).toBe(OPERATOR_ID);
    expect(parsed.searchParams.get("clinicId")).toBe(CLINIC_ID);
    expect(parsed.searchParams.get("departmentId")).toBe(DEPARTMENT_ID);
    expect(parsed.searchParams.get("mode")).toBe("in_person");
    expect(parsed.searchParams.get("date")).toBe("2026-08-03");
    expect(parsed.searchParams.get("page")).toBe("2");
    expect(parsed.searchParams.get("limit")).toBe("50");
    expect(parsed.searchParams.has("from")).toBe(false);
    expect(parsed.searchParams.has("to")).toBe(false);
  });

  it("supports the Server from/to range form when date is not provided", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(listResponse([])));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchPublicSlots({
        from: "2026-08-03T00:00:00.000Z",
        to: "2026-08-04T00:00:00.000Z",
      }),
    ).resolves.toMatchObject({ items: [] });

    const [url] = firstCall(fetchMock);
    const parsed = new URL(String(url));
    expect(parsed.searchParams.get("from")).toBe(
      "2026-08-03T00:00:00.000Z",
    );
    expect(parsed.searchParams.get("to")).toBe("2026-08-04T00:00:00.000Z");
    expect(parsed.searchParams.has("date")).toBe(false);
  });

  it.each([
    ["an invalid operatorId", { operatorId: "not-an-id" }, "operatorId"],
    ["an invalid clinicId", { clinicId: "123" }, "clinicId"],
    ["an invalid departmentId", { departmentId: "xyz" }, "departmentId"],
    ["an unsupported mode", { mode: "phone" }, "mode"],
    ["an impossible calendar date", { date: "2026-02-31" }, "date"],
    ["a malformed date", { date: "03-08-2026" }, "date"],
    ["page zero", { page: 0 }, "page"],
    ["a limit above 50", { limit: 51 }, "limit"],
    [
      "date combined with from/to",
      { date: "2026-08-03", from: "2026-08-03T00:00:00.000Z" },
      "date",
    ],
    [
      "a reversed from/to range",
      { from: "2026-08-05T00:00:00.000Z", to: "2026-08-03T00:00:00.000Z" },
      "to",
    ],
    [
      "a from/to range longer than 62 days",
      { from: "2026-01-01T00:00:00.000Z", to: "2026-03-10T00:00:00.000Z" },
      "to",
    ],
  ])("rejects %s before sending a request", async (_label, query, path) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchPublicSlots(query as unknown as PublicSlotListQuery),
    ).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: expect.arrayContaining([
        expect.objectContaining({ path }),
      ]),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an unexpected success response shape", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: { items: [PUBLIC_SLOT], pagination: { page: 1 } },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchPublicSlots()).rejects.toMatchObject({
      status: 200,
      code: "INVALID_RESPONSE",
    });
  });

  it("surfaces network failures through ApiError", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchPublicSlots()).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
    });
  });
});

describe("public slot detail API wrapper", () => {
  it("requests GET /slots/:slotId and validates the wrapped slot", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ success: true, data: { slot: PUBLIC_SLOT } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const slot = await fetchPublicSlot(SLOT_ID);

    expect(slot).toEqual(PUBLIC_SLOT);
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe(
      `http://localhost:5000/api/v1/slots/${SLOT_ID}`,
    );
    expect(init).toMatchObject({ method: "GET", credentials: "omit" });
  });

  it("rejects a malformed slotId before sending a request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchPublicSlot("not-an-id")).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: expect.arrayContaining([
        expect.objectContaining({ path: "slotId" }),
      ]),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects non-available or malformed slot payloads", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: { slot: { ...PUBLIC_SLOT, status: "held" } },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchPublicSlot(SLOT_ID)).rejects.toMatchObject({
      status: 200,
      code: "INVALID_RESPONSE",
    });
  });

  it("maps a Server not-found envelope to ApiError", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          success: false,
          error: {
            code: "RESOURCE_NOT_FOUND",
            message: "The requested resource was not found.",
          },
        },
        404,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchPublicSlot(SLOT_ID)).rejects.toMatchObject({
      status: 404,
      code: "RESOURCE_NOT_FOUND",
      message: "The requested resource was not found.",
    });
  });
});
