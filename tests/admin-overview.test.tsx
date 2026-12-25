import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminAnalytics } from "@/lib/api/analytics";

const mocks = vi.hoisted(() => ({
  fetchAnalytics: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/analytics", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/analytics")>();
  return {
    ...actual,
    fetchAdminAnalytics: (...args: unknown[]) =>
      mocks.fetchAnalytics(...args),
  };
});

import { AdminOverview } from "@/features/dashboard/admin/admin-overview";

function money(poisha: number, amount: string) {
  return {
    poisha,
    currency: "BDT" as const,
    amount,
    display: `BDT ${amount}`,
  };
}

const ANALYTICS: AdminAnalytics = {
  generatedAt: "2026-08-01T10:00:00.000Z",
  timezone: "Asia/Dhaka",
  currency: "BDT",
  revenue: {
    grossPoisha: 500_000,
    onlinePaidPoisha: 400_000,
    payAtClinicCollectedPoisha: 100_000,
    refundsPoisha: 50_000,
    netPoisha: 450_000,
    gross: money(500_000, "5,000"),
    onlinePaid: money(400_000, "4,000"),
    payAtClinicCollected: money(100_000, "1,000"),
    refunds: money(50_000, "500"),
    net: money(450_000, "4,500"),
  },
  users: {
    total: 42,
    active: 40,
    suspended: 2,
    byRole: { admin: 2, operator: 10, patient: 30 },
  },
  appointments: {
    active: {
      total: 7,
      byStatus: { pending: 3, confirmed: 2, in_progress: 2 },
    },
  },
  topDepartments: [
    {
      departmentId: "680000000000000000000701",
      name: "Cardiology",
      slug: "cardiology",
      totalAppointments: 9,
      completedAppointments: 5,
      activeAppointments: 2,
      cancelledAppointments: 2,
    },
  ],
};

beforeEach(() => {
  mocks.fetchAnalytics.mockReset();
});

describe("admin overview", () => {
  it("renders live platform metrics and operational shortcuts", async () => {
    mocks.fetchAnalytics.mockResolvedValue(ANALYTICS);

    render(<AdminOverview />);

    expect(
      await screen.findByText("BDT 4,500"),
    ).toBeInTheDocument();
    expect(mocks.fetchAnalytics).toHaveBeenCalledWith("test-token", {
      signal: expect.any(AbortSignal),
    });
    expect(
      screen.getByRole("heading", { name: "Platform overview" }),
    ).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("BDT 5,000")).toBeInTheDocument();
    expect(
      screen.getByText("40 active · 2 suspended"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "3 pending · 2 confirmed · 2 in progress",
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /review applications/i }),
    ).toHaveAttribute("href", "/dashboard/admin/operators");
    expect(
      screen.getByRole("link", { name: /full analytics/i }),
    ).toHaveAttribute("href", "/dashboard/admin/analytics");
    expect(
      screen.getByRole("link", { name: /doctor management/i }),
    ).toHaveAttribute("href", "/dashboard/admin/operators");
    expect(
      screen.getByRole("link", { name: /transactions/i }),
    ).toHaveAttribute("href", "/dashboard/admin/transactions");
    expect(
      screen.queryByRole("heading", { name: "Global analytics" }),
    ).not.toBeInTheDocument();
    // Compact overview intentionally omits breakdown-only labels.
    expect(
      screen.queryByRole("heading", { name: "Revenue breakdown" }),
    ).not.toBeInTheDocument();
  });

  it("shows a retryable error and recovers after retrying", async () => {
    mocks.fetchAnalytics.mockRejectedValueOnce(
      new Error("Synthetic analytics failure"),
    );
    const user = userEvent.setup();

    render(<AdminOverview />);

    expect(
      await screen.findByText("Platform analytics could not be loaded"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Synthetic analytics failure"),
    ).toBeInTheDocument();

    mocks.fetchAnalytics.mockResolvedValueOnce(ANALYTICS);
    await user.click(screen.getByRole("button", { name: /try again/i }));

    expect(await screen.findByText("BDT 4,500")).toBeInTheDocument();
    expect(mocks.fetchAnalytics).toHaveBeenCalledTimes(2);
  });
});
