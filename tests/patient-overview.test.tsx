import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppointmentDto } from "@/lib/api/appointments";
import type { OperatorListItem } from "@/lib/api/discovery";
import type { AppointmentWithOperator } from "@/features/dashboard/patient/patient-data";

const mocks = vi.hoisted(() => ({
  loadAppointments: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/features/dashboard/patient/patient-data", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/features/dashboard/patient/patient-data")
    >();
  return {
    ...actual,
    loadAppointmentsWithOperators: (...args: unknown[]) =>
      mocks.loadAppointments(...args),
  };
});

import { PatientOverview } from "@/features/dashboard/patient/patient-overview";

const PATIENT_ID = "680000000000000000000301";
const OPERATOR_ID = "680000000000000000000401";
const CLINIC_ID = "680000000000000000000601";

const OPERATOR: OperatorListItem = {
  id: OPERATOR_ID,
  name: "Dr. Synthetic Cardiologist",
  qualifications: ["MBBS", "FCPS"],
  directoryRecordType: "demo",
  department: { id: "680000000000000000000701", name: "Cardiology", slug: "cardiology" },
  specialties: [],
  clinics: [
    {
      id: CLINIC_ID,
      name: "Synthetic Heart Clinic",
      slug: "synthetic-heart-clinic",
      city: "Dhaka",
      address: "12 Synthetic Road",
    },
  ],
  availableFeeRange: null,
};

function appointment(overrides: Partial<AppointmentDto> = {}): AppointmentDto {
  return {
    id: "680000000000000000000201",
    patientId: PATIENT_ID,
    operatorId: OPERATOR_ID,
    clinicId: CLINIC_ID,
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

function entry(
  id: string,
  overrides: Partial<AppointmentDto>,
  operator: OperatorListItem | null = OPERATOR,
): AppointmentWithOperator {
  return { appointment: appointment({ id, ...overrides }), operator };
}

function statValue(label: string): string {
  const labelNode = screen.getByText(label, { selector: "p" });
  const card = labelNode.closest("article");
  expect(card).not.toBeNull();
  return within(card!).getByText(/^\d+$/).textContent ?? "";
}

beforeEach(() => {
  mocks.loadAppointments.mockReset();
});

describe("patient overview", () => {
  it("summarizes appointment counts and highlights the next active visit", async () => {
    mocks.loadAppointments.mockResolvedValue({
      items: [
        entry("680000000000000000000211", {
          status: "confirmed",
          startsAt: "2026-08-08T03:00:00.000Z",
          startsAtDhaka: "2026-08-08 09:00 AM",
        }),
        entry("680000000000000000000212", {
          status: "pending",
          startsAt: "2026-08-06T03:00:00.000Z",
          startsAtDhaka: "2026-08-06 09:00 AM",
        }),
        entry(
          "680000000000000000000213",
          { status: "completed", startsAtDhaka: "2026-07-01 09:00 AM" },
          null,
        ),
        entry("680000000000000000000214", {
          status: "cancelled",
          startsAtDhaka: "2026-06-01 09:00 AM",
        }),
      ],
      pagination: {
        page: 1,
        limit: 50,
        totalItems: 4,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    render(<PatientOverview />);

    expect(
      await screen.findByRole("heading", { name: "Upcoming visits" }),
    ).toBeInTheDocument();
    expect(mocks.loadAppointments).toHaveBeenCalledWith(
      { page: 1, limit: 50, sort: "asc" },
      "test-token",
      expect.any(AbortSignal),
    );
    expect(statValue("Upcoming")).toBe("2");
    expect(statValue("Completed")).toBe("1");
    expect(statValue("Cancelled")).toBe("1");
    expect(statValue("Total appointments")).toBe("4");

    const nextSection = screen.getByRole("heading", {
      name: "Next appointment",
    }).parentElement;
    expect(nextSection).not.toBeNull();
    expect(within(nextSection!).getByText("Dr. Synthetic Cardiologist")).toBeInTheDocument();
    expect(within(nextSection!).getByText("2026-08-06 09:00 AM")).toBeInTheDocument();
    expect(within(nextSection!).getByText("Synthetic Heart Clinic, Dhaka")).toBeInTheDocument();
    expect(within(nextSection!).getByText("Pending")).toBeInTheDocument();
  });

  it("shows an honest empty state when the patient has no appointments", async () => {
    mocks.loadAppointments.mockResolvedValue({
      items: [],
      pagination: {
        page: 1,
        limit: 50,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    render(<PatientOverview />);

    expect(
      await screen.findByText(
        "You have no upcoming appointments. Browse verified specialists to find care.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No upcoming visits are scheduled."),
    ).toBeInTheDocument();
    expect(statValue("Total appointments")).toBe("0");
  });

  it("surfaces a retryable load error", async () => {
    mocks.loadAppointments.mockRejectedValue(
      new Error("Synthetic overview failure"),
    );

    render(<PatientOverview />);

    expect(
      await screen.findByText("Your care summary could not be loaded"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Synthetic overview failure"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /try again/i }),
    ).toBeInTheDocument();
  });
});
