import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchProfile: vi.fn(),
  addAssociation: vi.fn(),
  removeAssociation: vi.fn(),
  fetchClinics: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/operator-profile", () => ({
  fetchMyOperatorProfile: (...args: unknown[]) => mocks.fetchProfile(...args),
  addMyClinicAssociation: (...args: unknown[]) => mocks.addAssociation(...args),
  removeMyClinicAssociation: (...args: unknown[]) =>
    mocks.removeAssociation(...args),
}));

vi.mock("@/lib/api/discovery", () => ({
  fetchClinics: (...args: unknown[]) => mocks.fetchClinics(...args),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { OperatorClinics } from "@/features/dashboard/operator/clinics/operator-clinics";

const ALPHA = {
  id: "690000000000000000000001",
  name: "Alpha Clinic",
  slug: "alpha-clinic",
  address: "1 Alpha Road",
  city: "Dhaka",
  location: { type: "Point" as const, coordinates: [90.4, 23.8] as [number, number] },
  departments: [],
  amenities: [],
};
const BETA = {
  ...ALPHA,
  id: "690000000000000000000002",
  name: "Beta Clinic",
  slug: "beta-clinic",
  address: "2 Beta Road",
};

const PROFILE = {
  userId: "680000000000000000000001",
  name: "Synthetic Operator",
  email: "operator@example.test",
  qualifications: [],
  department: null,
  clinics: [
    {
      id: ALPHA.id,
      name: ALPHA.name,
      slug: ALPHA.slug,
      city: ALPHA.city,
      address: ALPHA.address,
      publiclyVisible: true,
    },
  ],
  verificationStatus: "pending" as const,
  accountStatus: "active" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const PAGINATION = {
  page: 1,
  limit: 50,
  totalItems: 2,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

beforeEach(() => {
  for (const mock of [
    mocks.fetchProfile,
    mocks.addAssociation,
    mocks.removeAssociation,
    mocks.fetchClinics,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
  mocks.fetchProfile.mockResolvedValue(PROFILE);
  mocks.fetchClinics.mockResolvedValue({ items: [ALPHA, BETA], pagination: PAGINATION });
});

describe("operator clinic associations", () => {
  it("lists associated clinics with public visibility and excludes them from the add list", async () => {
    render(<OperatorClinics />);

    expect(await screen.findByText("Alpha Clinic")).toBeInTheDocument();
    expect(screen.getByText("Publicly visible")).toBeInTheDocument();

    const select = screen.getByLabelText(/^clinic$/i);
    expect(
      within(select).getByRole("option", { name: /Beta Clinic/ }),
    ).toBeInTheDocument();
    expect(
      within(select).queryByRole("option", { name: /Alpha Clinic/ }),
    ).not.toBeInTheDocument();
  });

  it("adds an association through the self-scoped API", async () => {
    const user = userEvent.setup();
    mocks.addAssociation.mockResolvedValue(PROFILE);
    render(<OperatorClinics />);
    await screen.findByText("Alpha Clinic");

    await user.selectOptions(screen.getByLabelText(/^clinic$/i), BETA.id);
    await user.click(screen.getByRole("button", { name: /add association/i }));

    await waitFor(() =>
      expect(mocks.addAssociation).toHaveBeenCalledWith(BETA.id, "test-token"),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Clinic association added",
    );
  });

  it("removes an association only after confirmation", async () => {
    const user = userEvent.setup();
    mocks.removeAssociation.mockResolvedValue(PROFILE);
    render(<OperatorClinics />);
    await screen.findByText("Alpha Clinic");

    await user.click(screen.getByRole("button", { name: /^remove$/i }));
    const group = screen.getByRole("group", { name: /remove confirmation/i });
    expect(mocks.removeAssociation).not.toHaveBeenCalled();

    await user.click(
      within(group).getByRole("button", { name: /confirm removal/i }),
    );

    await waitFor(() =>
      expect(mocks.removeAssociation).toHaveBeenCalledWith(
        ALPHA.id,
        "test-token",
      ),
    );
  });

  it("shows the empty association state", async () => {
    mocks.fetchProfile.mockResolvedValue({ ...PROFILE, clinics: [] });
    render(<OperatorClinics />);

    expect(
      await screen.findByText(/no clinic is associated with your profile yet/i),
    ).toBeInTheDocument();
  });

  it("shows a retryable error state", async () => {
    mocks.fetchProfile.mockRejectedValue(new Error("Synthetic association failure"));
    render(<OperatorClinics />);

    expect(
      await screen.findByText("Clinics could not be loaded"),
    ).toBeInTheDocument();
  });
});
