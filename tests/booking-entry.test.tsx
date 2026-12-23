import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  search: "",
  fetchOperator: vi.fn(),
  fetchPublicSlots: vi.fn(),
}));

const authMocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  getAuthGeneration: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => authMocks,
}));

vi.mock("@/lib/api/discovery", () => ({
  fetchOperator: (...args: unknown[]) => mocks.fetchOperator(...args),
}));

vi.mock("@/lib/api/slots", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/slots")>();
  return {
    ...actual,
    fetchPublicSlots: (...args: unknown[]) =>
      mocks.fetchPublicSlots(...args),
  };
});

import { BookingEntry } from "@/features/appointments/components/booking-entry";
import { ApiError } from "@/lib/api/client";
import type { OperatorListItem } from "@/lib/api/discovery";
import type { PublicSlotListResult } from "@/lib/api/slots";

const OPERATOR_ID = "680000000000000000000401";
const CLINIC_ID = "670000000000000000000101";
const DEPARTMENT_ID = "670000000000000000000001";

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
  clinics: [
    {
      id: CLINIC_ID,
      name: "City Clinic",
      slug: "city-clinic",
      city: "Dhaka",
      address: "1 Example Road",
    },
  ],
  availableFeeRange: null,
};

function emptySlots(): PublicSlotListResult {
  return {
    items: [],
    pagination: {
      page: 1,
      limit: 50,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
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

beforeEach(() => {
  mocks.search = `operatorId=${OPERATOR_ID}`;
  mocks.fetchOperator.mockReset();
  mocks.fetchPublicSlots.mockReset();
  authMocks.getAccessToken.mockReset();
  authMocks.getAuthGeneration.mockReset();
  authMocks.refresh.mockReset();
  mocks.fetchOperator.mockResolvedValue(OPERATOR);
  mocks.fetchPublicSlots.mockResolvedValue(emptySlots());
  authMocks.getAccessToken.mockReturnValue("patient-token");
  authMocks.getAuthGeneration.mockReturnValue(1);
  authMocks.refresh.mockResolvedValue(null);
});

describe("BookingEntry", () => {
  it("shows the initial specialist loading state and then the Task 1 context with the slot picker", async () => {
    const pending = deferred<OperatorListItem>();
    mocks.fetchOperator.mockReturnValueOnce(pending.promise);

    render(<BookingEntry />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Book an appointment",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(OPERATOR_ID)).toBeInTheDocument();
    expect(
      screen.getByText("Loading specialist details…"),
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve(OPERATOR);
      await pending.promise;
    });

    expect(
      await screen.findByText("Dr. Synthetic Specialist"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Find an available slot" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View specialist profile" }),
    ).toHaveAttribute("href", `/doctors/${OPERATOR_ID}`);
    expect(
      screen.getByRole("link", { name: "Browse other specialists" }),
    ).toHaveAttribute("href", "/doctors");
    expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(1);
    expect(
      (mocks.fetchPublicSlots.mock.calls[0]?.[0] as { operatorId?: string })
        .operatorId,
    ).toBe(OPERATOR_ID);
    expect(
      await screen.findByText("No available slots"),
    ).toBeInTheDocument();
  });

  it("shows the booking submission form with supported payment methods after selecting a slot", async () => {
    const user = userEvent.setup();
    mocks.fetchPublicSlots.mockResolvedValueOnce({
      items: [
        {
          id: "680000000000000000000501",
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
        },
      ],
      pagination: {
        page: 1,
        limit: 50,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    render(<BookingEntry />);

    await user.click(
      await screen.findByRole("button", {
        name: /Start 09:00 End 09:30/,
      }),
    );

    expect(
      await screen.findByRole("heading", { name: "Complete your booking" }),
    ).toBeInTheDocument();
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.map((radio) => radio.value)).toEqual([
      "stripe",
      "pay_at_clinic",
    ]);
    expect(
      screen.getByRole("button", { name: "Book appointment" }),
    ).toBeDisabled();
  });

  it("shows an unavailable specialist state when the public operator profile is not found", async () => {
    mocks.fetchOperator.mockRejectedValueOnce(
      new ApiError(
        404,
        "RESOURCE_NOT_FOUND",
        "The requested resource was not found.",
      ),
    );

    render(<BookingEntry />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Specialist unavailable");
    expect(alert).toHaveTextContent(
      /booking link may be outdated, or the specialist may be inactive or unverified/i,
    );
    expect(screen.getByText(OPERATOR_ID)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Find a specialist" }),
    ).toHaveAttribute("href", "/doctors");
    expect(
      screen.getByRole("link", { name: "My appointments" }),
    ).toHaveAttribute("href", "/dashboard/patient/appointments");
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Find an available slot" }),
    ).not.toBeInTheDocument();
    expect(mocks.fetchPublicSlots).not.toHaveBeenCalled();
  });

  it("shows an API error for the specialist profile and retries", async () => {
    const user = userEvent.setup();
    mocks.fetchOperator
      .mockRejectedValueOnce(
        new ApiError(
          0,
          "NETWORK_ERROR",
          "Unable to reach the CareSync API. Please check your connection and try again.",
        ),
      )
      .mockResolvedValueOnce(OPERATOR);

    render(<BookingEntry />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Unable to load specialist details");
    expect(alert).toHaveTextContent(
      "Unable to reach the CareSync API. Please check your connection and try again.",
    );
    expect(mocks.fetchPublicSlots).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByText("Dr. Synthetic Specialist"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Find an available slot" }),
    ).toBeInTheDocument();
    expect(mocks.fetchOperator).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a missing operatorId", ""],
    ["a malformed operatorId", "operatorId=not-an-id"],
    ["a short operatorId", "operatorId=68000000000000000000040"],
  ])("shows a safe recovery state for %s", (_label, search) => {
    mocks.search = search;
    render(<BookingEntry />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Choose a specialist to book",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/missing a valid specialist selection/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Find a specialist" }),
    ).toHaveAttribute("href", "/doctors");
    expect(
      screen.getByRole("link", { name: "My appointments" }),
    ).toHaveAttribute("href", "/dashboard/patient/appointments");
    expect(
      screen.queryByRole("heading", { level: 1, name: "Book an appointment" }),
    ).not.toBeInTheDocument();
    expect(mocks.fetchOperator).not.toHaveBeenCalled();
    expect(mocks.fetchPublicSlots).not.toHaveBeenCalled();
  });
});
