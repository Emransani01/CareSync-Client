import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { OperatorAnalytics } from "@/lib/api/analytics";
import type { OperatorQueueResult } from "@/lib/api/appointments";
import type { OperatorOwnProfile } from "@/lib/api/operator-profile";
import type { OperatorVerificationDocument } from "@/lib/api/operator-verification";

const mocks = vi.hoisted(() => ({
  fetchProfile: vi.fn(),
  listDocuments: vi.fn(),
  getQueue: vi.fn(),
  fetchAnalytics: vi.fn(),
  fetchDepartments: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/discovery", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/discovery")>();
  return {
    ...actual,
    fetchDepartments: (...args: unknown[]) => mocks.fetchDepartments(...args),
  };
});

vi.mock("@/lib/api/operator-profile", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/operator-profile")>();
  return {
    ...actual,
    fetchMyOperatorProfile: (...args: unknown[]) => mocks.fetchProfile(...args),
  };
});

vi.mock("@/lib/api/operator-verification", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/operator-verification")>();
  return {
    ...actual,
    listMyVerificationDocuments: (...args: unknown[]) =>
      mocks.listDocuments(...args),
  };
});

vi.mock("@/lib/api/appointments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/appointments")>();
  return {
    ...actual,
    getOperatorQueue: (...args: unknown[]) => mocks.getQueue(...args),
  };
});

vi.mock("@/lib/api/analytics", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/analytics")>();
  return {
    ...actual,
    fetchOperatorAnalytics: (...args: unknown[]) =>
      mocks.fetchAnalytics(...args),
  };
});

import { OperatorOverview } from "@/features/dashboard/operator/operator-overview";

const OPERATOR_ID = "670000000000000000000001";
const PATIENT_ID = "680000000000000000000301";

const PROFILE: OperatorOwnProfile = {
  userId: OPERATOR_ID,
  name: "Synthetic Doctor",
  email: "doctor@example.test",
  qualifications: ["MBBS", "FCPS"],
  professionalTitle: "Consultant Cardiologist",
  bio: "Synthetic cardiology profile.",
  experienceYears: 9,
  specialties: [],
  directoryRecordType: "demo",
  directoryReviewStatus: "not_required",
  directoryReviewHistory: [],
  profileProvenance: [],
  department: {
    id: "670000000000000000000002",
    name: "Cardiology",
    slug: "cardiology",
  },
  clinics: [],
  verificationStatus: "verified",
  verificationSubmittedAt: "2026-01-02T00:00:00.000Z",
  accountStatus: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const DOCUMENT: OperatorVerificationDocument = {
  id: "670000000000000000000003",
  operatorId: OPERATOR_ID,
  documentType: "medical_license",
  title: "BMDC license",
  mimeType: "application/pdf",
  sizeBytes: 1024,
  fileName: "license.pdf",
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const QUEUE: OperatorQueueResult = {
  date: "2026-08-06",
  timezone: "Asia/Dhaka",
  totalItems: 2,
  items: [
    {
      id: "680000000000000000000201",
      patientId: PATIENT_ID,
      operatorId: OPERATOR_ID,
      clinicId: "680000000000000000000601",
      departmentId: "670000000000000000000002",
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
      queuePosition: 1,
    },
  ],
};

function money(poisha: number, amount: string) {
  return {
    poisha,
    currency: "BDT" as const,
    amount,
    display: `BDT ${amount}`,
  };
}

const ANALYTICS: OperatorAnalytics = {
  operatorId: OPERATOR_ID,
  generatedAt: "2026-08-06T10:00:00.000Z",
  timezone: "Asia/Dhaka",
  currency: "BDT",
  collections: {
    grossPoisha: 500_000,
    onlinePaidPoisha: 500_000,
    payAtClinicCollectedPoisha: 0,
    refundsPoisha: 50_000,
    netPoisha: 450_000,
    gross: money(500_000, "5,000"),
    onlinePaid: money(500_000, "5,000"),
    payAtClinicCollected: money(0, "0"),
    refunds: money(50_000, "500"),
    net: money(450_000, "4,500"),
  },
  appointments: {
    byBookingMonth: [],
    byCompletedMonth: [
      { month: "2026-06", completed: 4 },
      { month: "2026-07", completed: 3 },
    ],
  },
  rating: {
    averageRating: 4.6,
    reviewCount: 5,
    eligibility: "eligible",
  },
};

beforeEach(() => {
  mocks.fetchProfile.mockReset();
  mocks.listDocuments.mockReset();
  mocks.getQueue.mockReset();
  mocks.fetchAnalytics.mockReset();
  mocks.fetchDepartments.mockReset();
  mocks.fetchDepartments.mockResolvedValue({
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
  mocks.fetchProfile.mockResolvedValue(PROFILE);
  mocks.listDocuments.mockResolvedValue({
    items: [DOCUMENT],
    pagination: {
      page: 1,
      limit: 50,
      totalItems: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  });
  mocks.getQueue.mockResolvedValue(QUEUE);
  mocks.fetchAnalytics.mockResolvedValue(ANALYTICS);
});

describe("operator overview (verified)", () => {
  it("loads today's queue, revenue, rating, and completed months for verified operators", async () => {
    render(<OperatorOverview />);

    expect(await screen.findByText("BDT 4,500")).toBeInTheDocument();
    expect(mocks.fetchProfile).toHaveBeenCalledWith("test-token", {
      signal: expect.any(AbortSignal),
    });
    expect(mocks.listDocuments).toHaveBeenCalledWith(
      "test-token",
      { page: 1, limit: 50 },
      { signal: expect.any(AbortSignal) },
    );
    expect(mocks.getQueue).toHaveBeenCalledWith(
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      "test-token",
      { signal: expect.any(AbortSignal) },
    );
    expect(mocks.fetchAnalytics).toHaveBeenCalledWith("test-token", {
      signal: expect.any(AbortSignal),
    });

    expect(screen.getByText("Today at a glance")).toBeInTheDocument();
    expect(screen.getByText("Today's queue")).toBeInTheDocument();
    expect(screen.getByText("Net revenue")).toBeInTheDocument();
    expect(screen.getByText("4.6 / 5")).toBeInTheDocument();
    expect(screen.getByText("5 approved reviews")).toBeInTheDocument();
    expect(screen.getByText("Completed months")).toBeInTheDocument();

    expect(screen.getByText(/#1 · 2026-08-06 09:00 AM/)).toBeInTheDocument();
    expect(screen.getByText(/Patient .* · Online · BDT 1,500/)).toBeInTheDocument();
    expect(screen.getByText("verified")).toBeInTheDocument();
    expect(screen.getByText("BMDC license")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /open queue/i }),
    ).toHaveAttribute("href", "/dashboard/operator/queue");
    expect(
      screen.getByRole("link", { name: /full analytics/i }),
    ).toHaveAttribute("href", "/dashboard/operator/analytics");
  });

  it("does not load queue or analytics for unverified operators", async () => {
    mocks.fetchProfile.mockResolvedValue({
      ...PROFILE,
      verificationStatus: "pending",
    });
    mocks.listDocuments.mockResolvedValue({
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

    render(<OperatorOverview />);

    expect(await screen.findByText("pending")).toBeInTheDocument();
    expect(mocks.getQueue).not.toHaveBeenCalled();
    expect(mocks.fetchAnalytics).not.toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: /schedule and slots/i }),
    ).toHaveAttribute("href", "/dashboard/operator/schedule");
    expect(screen.queryByText("Net revenue")).not.toBeInTheDocument();
  });
});
