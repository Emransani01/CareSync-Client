import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listOperators: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/admin-operators", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/admin-operators")>();
  return {
    ...actual,
    listOperatorsForAdmin: (...args: unknown[]) =>
      mocks.listOperators(...args),
  };
});

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { AdminOperators } from "@/features/dashboard/admin/operators/admin-operators";

const OPERATOR = {
  userId: "670000000000000000000010",
  name: "Dr. Synthetic Operator",
  email: "operator@example.test",
  verificationStatus: "verified" as const,
  bmdcConfirmationStatus: "internally_reviewed" as const,
  accountStatus: "active" as const,
  clinicCount: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

beforeEach(() => {
  mocks.listOperators.mockReset();
  mocks.listOperators.mockResolvedValue({
    items: [OPERATOR],
    pagination: {
      page: 1,
      limit: 10,
      totalItems: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  });
});

describe("admin BM&DC directory filter", () => {
  it("shows the BM&DC status and sends the selected status filter", async () => {
    const user = userEvent.setup();
    render(<AdminOperators />);

    expect(await screen.findByText("Dr. Synthetic Operator")).toBeInTheDocument();
    expect(screen.getByText("BM&DC: Internal review only")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("BM&DC review"),
      "officially_confirmed",
    );

    await waitFor(() =>
      expect(mocks.listOperators).toHaveBeenLastCalledWith(
        expect.objectContaining({
          bmdcConfirmationStatus: "officially_confirmed",
          page: 1,
          limit: 10,
        }),
        "test-token",
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });
});
