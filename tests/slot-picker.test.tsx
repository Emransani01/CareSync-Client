import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  fetchPublicSlots: vi.fn(),
}));

vi.mock("@/lib/api/slots", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/slots")>();
  return {
    ...actual,
    fetchPublicSlots: (...args: unknown[]) =>
      mocks.fetchPublicSlots(...args),
  };
});

import { SlotPicker } from "@/features/appointments/components/slot-picker";
import { ApiError } from "@/lib/api/client";
import type { OperatorListItem } from "@/lib/api/discovery";
import type {
  PublicSlot,
  PublicSlotListResult,
} from "@/lib/api/slots";
import { todayDhakaDateKey } from "@/lib/scheduling/dhaka-time";

const OPERATOR_ID = "680000000000000000000401";
const DEPARTMENT_ID = "670000000000000000000001";
const CLINIC_A_ID = "670000000000000000000101";
const CLINIC_B_ID = "670000000000000000000102";
const SLOT_A_ID = "680000000000000000000501";
const SLOT_B_ID = "680000000000000000000502";
const HELD_SLOT_ID = "680000000000000000000503";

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

function listResult(
  items: PublicSlot[],
  pagination: Partial<PublicSlotListResult["pagination"]> = {},
): PublicSlotListResult {
  const page = pagination.page ?? 1;
  const limit = pagination.limit ?? 50;
  const totalItems = pagination.totalItems ?? items.length;
  const totalPages =
    pagination.totalPages ??
    (totalItems === 0 ? 0 : Math.ceil(totalItems / limit));
  return {
    items,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: pagination.hasNextPage ?? page < totalPages,
      hasPreviousPage: pagination.hasPreviousPage ?? page > 1,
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
  mocks.fetchPublicSlots.mockReset();
});

describe("SlotPicker", () => {
  it("loads slots for the default Dhaka date and shows Server date, start/end times, mode, and fee", async () => {
    mocks.fetchPublicSlots.mockResolvedValue(listResult([SLOT_A, SLOT_B]));

    render(<SlotPicker operator={OPERATOR} />);

    expect(
      await screen.findByRole("heading", { name: "Available slots" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/date \(asia\/dhaka\)/i)).toHaveValue(
      todayDhakaDateKey(),
    );
    expect(
      screen.getByText(/Dates and times are shown in Asia\/Dhaka/i),
    ).toBeInTheDocument();

    expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(1);
    const [query, options] = mocks.fetchPublicSlots.mock.calls[0] as [
      unknown,
      { signal?: AbortSignal },
    ];
    expect(query).toEqual({
      operatorId: OPERATOR_ID,
      date: todayDhakaDateKey(),
      page: 1,
      limit: 50,
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);

    expect(
      screen.getByRole("button", {
        name: /Mon, 3 Aug 2026.*Start 09:00.*End 09:30.*Mode Online.*Consultation fee ৳1,500/i,
      }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByRole("button", {
        name: /Mon, 3 Aug 2026.*Start 10:00.*End 10:30.*Mode In person.*Consultation fee ৳2,000/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("City Clinic, Dhaka")).toBeInTheDocument();
    expect(screen.getByText("Lakeside Clinic, Dhaka")).toBeInTheDocument();
  });

  it("selects one available slot and clearly states that selection is not a reservation", async () => {
    const user = userEvent.setup();
    mocks.fetchPublicSlots.mockResolvedValue(listResult([SLOT_A, SLOT_B]));

    render(<SlotPicker operator={OPERATOR} />);

    const first = await screen.findByRole("button", {
      name: /Start 09:00 End 09:30/,
    });
    const second = screen.getByRole("button", {
      name: /Start 10:00 End 10:30/,
    });

    await user.click(first);

    expect(first).toHaveAttribute("aria-pressed", "true");
    expect(second).toHaveAttribute("aria-pressed", "false");
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(screen.getByText("Selected slot")).toBeInTheDocument();
    expect(
      screen.getByText(/This selection is not a reservation/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No appointment has been created/i),
    ).toBeInTheDocument();

    await user.click(second);

    expect(second).toHaveAttribute("aria-pressed", "true");
    expect(first).toHaveAttribute("aria-pressed", "false");
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);

    await user.click(
      screen.getByRole("button", { name: "Clear selection" }),
    );

    expect(screen.queryByText("Selected slot")).not.toBeInTheDocument();
    expect(second).toHaveAttribute("aria-pressed", "false");
  });

  it("shows the slot loading state and then the no-slots state", async () => {
    const pending = deferred<PublicSlotListResult>();
    mocks.fetchPublicSlots.mockReturnValueOnce(pending.promise);

    render(<SlotPicker operator={OPERATOR} />);

    expect(
      screen.getByText("Loading available slots…"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Checking the latest availability from CareSync/i),
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve(listResult([]));
      await pending.promise;
    });

    expect(
      await screen.findByText("No available slots"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/There are no future available slots for/i),
    ).toBeInTheDocument();
  });

  it("shows network/API errors and retries the same filter query", async () => {
    const user = userEvent.setup();
    mocks.fetchPublicSlots
      .mockRejectedValueOnce(
        new ApiError(
          0,
          "NETWORK_ERROR",
          "Unable to reach the CareSync API. Please check your connection and try again.",
        ),
      )
      .mockResolvedValueOnce(listResult([SLOT_A]));

    render(<SlotPicker operator={OPERATOR} />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Unable to load available slots");
    expect(alert).toHaveTextContent(
      "Unable to reach the CareSync API. Please check your connection and try again.",
    );

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("button", { name: /Start 09:00 End 09:30/ }),
    ).toBeInTheDocument();
    expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(2);
    expect(mocks.fetchPublicSlots.mock.calls[1]?.[0]).toEqual(
      mocks.fetchPublicSlots.mock.calls[0]?.[0],
    );
  });

  it("shows an invalid filter state without requesting slots when the date is invalid", async () => {
    const user = userEvent.setup();
    mocks.fetchPublicSlots.mockResolvedValue(listResult([SLOT_A]));

    render(<SlotPicker operator={OPERATOR} />);

    await user.click(
      await screen.findByRole("button", { name: /Start 09:00 End 09:30/ }),
    );
    expect(screen.getByText("Selected slot")).toBeInTheDocument();

    const dateInput = screen.getByLabelText(/date \(asia\/dhaka\)/i);
    fireEvent.change(dateInput, { target: { value: "" } });

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Check your filters");
    expect(alert).toHaveTextContent("Choose a valid calendar date.");
    expect(dateInput).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText("Selected slot")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Start 09:00 End 09:30/ }),
    ).not.toBeInTheDocument();
    expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(1);
  });

  it("refreshes slots after clinic, mode, and date changes and clears the selection", async () => {
    const user = userEvent.setup();
    const clinicResult = deferred<PublicSlotListResult>();
    const modeResult = deferred<PublicSlotListResult>();
    const dateResult = deferred<PublicSlotListResult>();
    mocks.fetchPublicSlots
      .mockResolvedValueOnce(listResult([SLOT_A]))
      .mockReturnValueOnce(clinicResult.promise)
      .mockReturnValueOnce(modeResult.promise)
      .mockReturnValueOnce(dateResult.promise);

    render(<SlotPicker operator={OPERATOR} />);

    const first = await screen.findByRole("button", {
      name: /Start 09:00 End 09:30/,
    });
    await user.click(first);
    expect(screen.getByText("Selected slot")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Clinic"), CLINIC_B_ID);

    expect(
      screen.getByText("Loading available slots…"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Selected slot")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(2),
    );
    expect(mocks.fetchPublicSlots.mock.calls[1]?.[0]).toEqual({
      operatorId: OPERATOR_ID,
      clinicId: CLINIC_B_ID,
      date: todayDhakaDateKey(),
      page: 1,
      limit: 50,
    });

    await act(async () => {
      clinicResult.resolve(listResult([SLOT_B]));
      await clinicResult.promise;
    });

    const second = await screen.findByRole("button", {
      name: /Start 10:00 End 10:30/,
    });
    await user.click(second);

    await user.selectOptions(
      screen.getByLabelText("Consultation mode"),
      "online",
    );

    expect(screen.queryByText("Selected slot")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(3),
    );
    expect(mocks.fetchPublicSlots.mock.calls[2]?.[0]).toEqual({
      operatorId: OPERATOR_ID,
      clinicId: CLINIC_B_ID,
      mode: "online",
      date: todayDhakaDateKey(),
      page: 1,
      limit: 50,
    });

    await act(async () => {
      modeResult.resolve(listResult([]));
      await modeResult.promise;
    });
    expect(
      await screen.findByText("No available slots"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/date \(asia\/dhaka\)/i), {
      target: { value: "2026-08-05" },
    });

    await waitFor(() =>
      expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(4),
    );
    expect(mocks.fetchPublicSlots.mock.calls[3]?.[0]).toEqual({
      operatorId: OPERATOR_ID,
      clinicId: CLINIC_B_ID,
      mode: "online",
      date: "2026-08-05",
      page: 1,
      limit: 50,
    });

    await act(async () => {
      dateResult.resolve(listResult([SLOT_B]));
      await dateResult.promise;
    });
    expect(
      await screen.findByRole("button", { name: /Start 10:00 End 10:30/ }),
    ).toBeInTheDocument();
  });

  it("preselects the clinic filter when the specialist has exactly one clinic", async () => {
    mocks.fetchPublicSlots.mockResolvedValue(listResult([SLOT_A]));

    render(
      <SlotPicker operator={{ ...OPERATOR, clinics: [CLINIC_A] }} />,
    );

    expect(screen.getByLabelText("Clinic")).toHaveValue(CLINIC_A_ID);
    await screen.findByRole("heading", { name: "Available slots" });
    expect(mocks.fetchPublicSlots.mock.calls[0]?.[0]).toEqual({
      operatorId: OPERATOR_ID,
      clinicId: CLINIC_A_ID,
      date: todayDhakaDateKey(),
      page: 1,
      limit: 50,
    });
  });

  it("hides the clinic filter when the specialist has no listed clinics", async () => {
    mocks.fetchPublicSlots.mockResolvedValue(listResult([SLOT_A]));

    render(<SlotPicker operator={{ ...OPERATOR, clinics: [] }} />);

    expect(screen.queryByLabelText("Clinic")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Consultation mode")).toBeInTheDocument();
    await screen.findByRole("heading", { name: "Available slots" });
    expect(mocks.fetchPublicSlots.mock.calls[0]?.[0]).toEqual({
      operatorId: OPERATOR_ID,
      date: todayDhakaDateKey(),
      page: 1,
      limit: 50,
    });
  });

  it("never exposes unavailable slots as selectable and clears a selection that disappears on refresh", async () => {
    const user = userEvent.setup();
    const heldSlot = {
      ...SLOT_A,
      id: HELD_SLOT_ID,
      status: "held",
      startsAtDhaka: "2026-08-03T11:00:00+06:00",
      endsAtDhaka: "2026-08-03T11:30:00+06:00",
    } as unknown as PublicSlot;
    mocks.fetchPublicSlots
      .mockResolvedValueOnce(listResult([SLOT_A, heldSlot]))
      .mockResolvedValueOnce(listResult([SLOT_B]));

    render(<SlotPicker operator={OPERATOR} />);

    const first = await screen.findByRole("button", {
      name: /Start 09:00 End 09:30/,
    });
    expect(
      screen.queryByRole("button", { name: /Start 11:00/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Start 11:00/)).not.toBeInTheDocument();

    await user.click(first);
    expect(screen.getByText("Selected slot")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Refresh availability" }),
    );

    expect(
      await screen.findByText(
        /previously selected slot is no longer available/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Selected slot")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Start 09:00 End 09:30/ }),
    ).not.toBeInTheDocument();

    const second = screen.getByRole("button", {
      name: /Start 10:00 End 10:30/,
    });
    await user.click(second);
    expect(screen.getByText("Selected slot")).toBeInTheDocument();
    expect(mocks.fetchPublicSlots).toHaveBeenCalledTimes(2);
  });

  it("announces when more slot pages are available", async () => {
    mocks.fetchPublicSlots.mockResolvedValue(
      listResult([SLOT_A], {
        totalItems: 60,
        totalPages: 2,
        hasNextPage: true,
      }),
    );

    render(<SlotPicker operator={OPERATOR} />);

    expect(
      await screen.findByText(/Showing the first 1 of 60 available slots/i),
    ).toBeInTheDocument();
  });
});
