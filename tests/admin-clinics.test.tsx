import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  verify: vi.fn(),
  unverify: vi.fn(),
  fetchLocations: vi.fn(),
  fetchDepartments: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/admin-clinics", () => ({
  listClinicsForAdmin: (...args: unknown[]) => mocks.list(...args),
  createClinic: (...args: unknown[]) => mocks.create(...args),
  updateClinic: (...args: unknown[]) => mocks.update(...args),
  verifyClinic: (...args: unknown[]) => mocks.verify(...args),
  unverifyClinic: (...args: unknown[]) => mocks.unverify(...args),
}));

vi.mock("@/lib/api/discovery", () => ({
  fetchBangladeshLocations: (...args: unknown[]) =>
    mocks.fetchLocations(...args),
  fetchDepartments: (...args: unknown[]) => mocks.fetchDepartments(...args),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { AdminClinics } from "@/features/dashboard/admin/clinics/admin-clinics";

const CLINIC = {
  id: "680000000000000000000101",
  name: "Dhaka Heart Clinic",
  slug: "dhaka-heart-clinic",
  address: "12 Heart Road",
  city: "Dhaka",
  division: "dhaka",
  district: "dhaka",
  location: { type: "Point" as const, coordinates: [90.4125, 23.8103] as [number, number] },
  departmentIds: [],
  amenities: ["Parking"],
  verificationStatus: "pending" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const LIST_RESULT = {
  items: [CLINIC],
  pagination: {
    page: 1,
    limit: 8,
    totalItems: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
};

const LOCATIONS = [
  {
    code: "BD-C",
    slug: "dhaka",
    name: "Dhaka",
    districts: [
      { code: "BD-13", slug: "dhaka", name: "Dhaka", divisionSlug: "dhaka" },
    ],
  },
  {
    code: "BD-D",
    slug: "khulna",
    name: "Khulna",
    districts: [
      { code: "BD-27", slug: "khulna", name: "Khulna", divisionSlug: "khulna" },
    ],
  },
];

beforeEach(() => {
  for (const mock of [
    mocks.list,
    mocks.create,
    mocks.update,
    mocks.verify,
    mocks.unverify,
    mocks.fetchLocations,
    mocks.fetchDepartments,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
  mocks.list.mockResolvedValue(LIST_RESULT);
  mocks.fetchLocations.mockResolvedValue(LOCATIONS);
  mocks.fetchDepartments.mockResolvedValue({
    items: [{ id: "670000000000000000000001", name: "Cardiology", slug: "cardiology" }],
    pagination: LIST_RESULT.pagination,
  });
});

describe("admin clinic management UI", () => {
  it("lists clinics and sends search and location filters to the API", async () => {
    const user = userEvent.setup();
    render(<AdminClinics />);

    expect(await screen.findByText("Dhaka Heart Clinic")).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(
      { page: 1, limit: 8 },
      "test-token",
      expect.objectContaining({ signal: expect.anything() }),
    );

    await user.type(screen.getByLabelText(/search clinics/i), "heart");
    await user.click(screen.getByRole("button", { name: /^search$/i }));
    await user.selectOptions(
      screen.getByLabelText(/filter by division/i),
      "dhaka",
    );

    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith(
        { q: "heart", division: "dhaka", page: 1, limit: 8 },
        "test-token",
        expect.objectContaining({ signal: expect.anything() }),
      ),
    );
  });

  it("resets the district filter when the new division cannot contain it", async () => {
    const user = userEvent.setup();
    render(<AdminClinics />);

    const district = await screen.findByLabelText(/filter by district/i);
    await user.selectOptions(
      screen.getByLabelText(/filter by division/i),
      "khulna",
    );
    await user.selectOptions(district, "khulna");
    expect(district).toHaveValue("khulna");

    await user.selectOptions(
      screen.getByLabelText(/filter by division/i),
      "dhaka",
    );
    expect(district).toHaveValue("");
  });

  it("validates the create form and submits a valid clinic", async () => {
    const user = userEvent.setup();
    mocks.create.mockResolvedValue(CLINIC);
    render(<AdminClinics />);
    await screen.findByText("Dhaka Heart Clinic");

    await user.click(screen.getByRole("button", { name: /new clinic/i }));
    await user.click(screen.getByRole("button", { name: /create clinic/i }));

    expect(await screen.findByText("Clinic name is required.")).toBeInTheDocument();
    expect(screen.getByText("Address is required.")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Clinic name"), "Fresh Clinic");
    await user.type(screen.getByLabelText("Address"), "1 Fresh Road");
    await user.type(screen.getByLabelText("City / area"), "Dhaka");
    await user.type(screen.getByLabelText("Longitude"), "90.4");
    await user.type(screen.getByLabelText("Latitude"), "23.8");
    await user.click(screen.getByRole("button", { name: /create clinic/i }));

    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Fresh Clinic",
          address: "1 Fresh Road",
          city: "Dhaka",
          location: { type: "Point", coordinates: [90.4, 23.8] },
          departmentIds: [],
          amenities: [],
        }),
        "test-token",
      ),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Clinic created");
  });

  it("resets the create-form district when the division changes", async () => {
    const user = userEvent.setup();
    render(<AdminClinics />);
    await screen.findByText("Dhaka Heart Clinic");

    await user.click(screen.getByRole("button", { name: /new clinic/i }));
    const division = await screen.findByLabelText(/^division$/i);
    const district = screen.getByLabelText(/^district$/i);
    await user.selectOptions(division, "khulna");
    await user.selectOptions(district, "khulna");
    expect(district).toHaveValue("khulna");

    await user.selectOptions(division, "dhaka");
    expect(district).toHaveValue("");
  });

  it("verifies a clinic only after explicit confirmation", async () => {
    const user = userEvent.setup();
    mocks.verify.mockResolvedValue({ ...CLINIC, verificationStatus: "verified" });
    render(<AdminClinics />);
    await screen.findByText("Dhaka Heart Clinic");

    await user.click(screen.getByRole("button", { name: /verify clinic/i }));
    const group = screen.getByRole("group", { name: /verify clinic confirmation/i });
    expect(mocks.verify).not.toHaveBeenCalled();

    await user.click(within(group).getByRole("button", { name: /confirm verification/i }));

    await waitFor(() =>
      expect(mocks.verify).toHaveBeenCalledWith(CLINIC.id, "", "test-token"),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Clinic verified");
  });

  it("shows a retryable error state", async () => {
    mocks.list.mockRejectedValue(new Error("Synthetic clinic failure"));
    render(<AdminClinics />);

    expect(
      await screen.findByText("Clinics could not be loaded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Synthetic clinic failure")).toBeInTheDocument();
  });

  it("prevents duplicate clinic creation while the request is pending", async () => {
    const user = userEvent.setup();
    let resolveCreate!: (value: typeof CLINIC) => void;
    mocks.create.mockImplementation(
      () =>
        new Promise<typeof CLINIC>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    render(<AdminClinics />);
    await screen.findByText("Dhaka Heart Clinic");

    await user.click(screen.getByRole("button", { name: /new clinic/i }));
    await user.type(screen.getByLabelText("Clinic name"), "Fresh Clinic");
    await user.type(screen.getByLabelText("Address"), "1 Fresh Road");
    await user.type(screen.getByLabelText("City / area"), "Dhaka");
    await user.type(screen.getByLabelText("Longitude"), "90.4");
    await user.type(screen.getByLabelText("Latitude"), "23.8");

    const submit = screen.getByRole("button", { name: /create clinic/i });
    const form = submit.closest("form");
    expect(form).not.toBeNull();

    await user.click(submit);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    const pending = screen.getByRole("button", { name: "Saving…" });
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute("aria-busy", "true");

    fireEvent.submit(form!);
    fireEvent.submit(form!);
    expect(mocks.create).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate({ ...CLINIC, id: "680000000000000000000102", name: "Fresh Clinic" });
    });
    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Clinic created"),
    );
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
});
