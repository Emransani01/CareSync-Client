import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  search: "",
  fetchOperators: vi.fn(),
  fetchDepartments: vi.fn(),
  fetchClinics: vi.fn(),
  fetchBangladeshLocations: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => "/doctors",
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: vi.fn() },
}));

vi.mock("@/lib/api/discovery", () => ({
  fetchOperators: (...args: unknown[]) => mocks.fetchOperators(...args),
  fetchDepartments: (...args: unknown[]) => mocks.fetchDepartments(...args),
  fetchClinics: (...args: unknown[]) => mocks.fetchClinics(...args),
  fetchBangladeshLocations: (...args: unknown[]) =>
    mocks.fetchBangladeshLocations(...args),
}));

import { DoctorCatalog } from "@/features/doctors/components/doctor-catalog";
import type { OperatorListItem } from "@/lib/api/discovery";
import { DOCTOR_PAGE_SIZE } from "@/lib/doctors/search-params";

const PAGINATION = {
  page: 1,
  limit: DOCTOR_PAGE_SIZE,
  totalItems: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

const OPERATOR: OperatorListItem = {
  id: "680000000000000000000001",
  name: "Dr. Synthetic Specialist",
  qualifications: [],
  directoryRecordType: "demo",
  department: null,
  specialties: [],
  clinics: [],
  availableFeeRange: null,
};

const LOCATIONS = [
  {
    code: "BD-C",
    slug: "dhaka",
    name: "Dhaka",
    districts: [
      { code: "BD-13", slug: "dhaka", name: "Dhaka", divisionSlug: "dhaka" },
      { code: "BD-18", slug: "gazipur", name: "Gazipur", divisionSlug: "dhaka" },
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
  mocks.push.mockReset();
  mocks.search = "";
  mocks.fetchOperators.mockReset();
  mocks.fetchDepartments.mockReset();
  mocks.fetchClinics.mockReset();
  mocks.fetchBangladeshLocations.mockReset();
  mocks.toastError.mockReset();

  mocks.fetchOperators.mockResolvedValue({ items: [], pagination: PAGINATION });
  mocks.fetchDepartments.mockResolvedValue({
    items: [
      { id: "670000000000000000000001", name: "Cardiology", slug: "cardiology" },
    ],
    pagination: PAGINATION,
  });
  mocks.fetchClinics.mockResolvedValue({
    items: [
      {
        id: "690000000000000000000001",
        name: "Synthetic Clinic",
        slug: "synthetic-clinic",
        address: "Synthetic Road",
        city: "Dhaka",
        location: { type: "Point", coordinates: [90.41, 23.81] },
        departments: [],
        amenities: [],
      },
    ],
    pagination: PAGINATION,
  });
  mocks.fetchBangladeshLocations.mockResolvedValue(LOCATIONS);
});

describe("doctor catalog location filters", () => {
  it("renders division and district options from the canonical location API", async () => {
    render(<DoctorCatalog />);

    const division = await screen.findByLabelText(/^division$/i);
    await waitFor(() =>
      expect(
        within(division).getByRole("option", { name: "Dhaka" }),
      ).toBeInTheDocument(),
    );
    expect(
      within(division).getByRole("option", { name: "Khulna" }),
    ).toBeInTheDocument();

    // Without a division, districts stay available, grouped by division.
    const district = screen.getByLabelText(/^district$/i);
    expect(
      within(district).getByRole("option", { name: "Gazipur" }),
    ).toBeInTheDocument();
    expect(
      within(district).getByRole("option", { name: "Khulna" }),
    ).toBeInTheDocument();
  });

  it("shows a retry state when the canonical location options fail to load", async () => {
    mocks.fetchBangladeshLocations
      .mockRejectedValueOnce(new Error("Location service temporarily unavailable"))
      .mockResolvedValueOnce(LOCATIONS);
    const user = userEvent.setup();
    render(<DoctorCatalog />);
    expect(await screen.findByText(/filter options are unavailable/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^retry$/i }));
    const division = screen.getByLabelText(/^division$/i);
    expect(await within(division).findByRole("option", { name: "Dhaka" })).toBeInTheDocument();
  });

  it("shows loading feedback while canonical location options are pending", async () => {
    mocks.fetchBangladeshLocations.mockReturnValue(new Promise(() => undefined));
    render(<DoctorCatalog />);
    expect(screen.getByText("Loading filter options…")).toBeInTheDocument();
  });

  it("narrows districts and resets one that does not belong to the new division", async () => {
    const user = userEvent.setup();
    mocks.search = "division=khulna&district=khulna";
    render(<DoctorCatalog />);

    const division = await screen.findByLabelText(/^division$/i);
    await waitFor(() => expect(division).toHaveValue("khulna"));
    const district = screen.getByLabelText(/^district$/i);
    expect(district).toHaveValue("khulna");

    await user.selectOptions(division, "dhaka");

    expect(district).toHaveValue("");
    expect(
      within(district).queryByRole("option", { name: "Khulna" }),
    ).not.toBeInTheDocument();
    expect(
      within(district).getByRole("option", { name: "Gazipur" }),
    ).toBeInTheDocument();
  });

  it("resets the district whenever the selected division changes", async () => {
    const user = userEvent.setup();
    mocks.search = "district=dhaka";
    render(<DoctorCatalog />);

    const division = await screen.findByLabelText(/^division$/i);
    const district = screen.getByLabelText(/^district$/i);
    await waitFor(() => expect(district).toHaveValue("dhaka"));

    await user.selectOptions(division, "khulna");

    expect(district).toHaveValue("");
    expect(within(district).getByRole("option", { name: "Khulna" })).toBeInTheDocument();
    expect(within(district).queryByRole("option", { name: "Gazipur" })).not.toBeInTheDocument();
  });

  it("supports division-only and district-only API filters", async () => {
    mocks.search = "division=dhaka";
    const { rerender } = render(<DoctorCatalog />);
    await waitFor(() => expect(mocks.fetchOperators).toHaveBeenCalledWith(
      expect.objectContaining({ division: "dhaka" }),
      expect.anything(),
    ));
    mocks.fetchOperators.mockClear();
    mocks.search = "district=gazipur";
    rerender(<DoctorCatalog />);
    await waitFor(() => expect(mocks.fetchOperators).toHaveBeenCalledWith(
      expect.objectContaining({ district: "gazipur" }),
      expect.anything(),
    ));
  });

  it("synchronizes location filters with the URL and resets pagination", async () => {
    const user = userEvent.setup();
    mocks.search = "division=dhaka&district=dhaka&page=3";
    render(<DoctorCatalog />);

    await screen.findByLabelText(/^division$/i);
    await user.click(screen.getByRole("button", { name: /^apply$/i }));

    expect(mocks.push).toHaveBeenCalledWith(
      "/doctors?division=dhaka&district=dhaka",
      { scroll: false },
    );

    await user.click(
      screen.getByRole("button", { name: /clear all filters/i }),
    );
    expect(mocks.push).toHaveBeenLastCalledWith("/doctors", { scroll: false });
  });

  it("accepts an arbitrary typed area and preserves the administrative filters", async () => {
    const user = userEvent.setup();
    mocks.search = "division=dhaka&district=gazipur&page=3";
    const { rerender } = render(<DoctorCatalog />);

    const location = await screen.findByLabelText(
      /^city, area, or district$/i,
    );
    expect(location).toHaveAttribute("list", "doctor-city-options");

    await user.type(location, "Dhanmondi");
    await user.click(screen.getByRole("button", { name: /^apply$/i }));

    expect(mocks.push).toHaveBeenCalledWith(
      "/doctors?city=Dhanmondi&division=dhaka&district=gazipur",
      { scroll: false },
    );
    mocks.search = "city=Dhanmondi&division=dhaka&district=gazipur";
    rerender(<DoctorCatalog />);
    await waitFor(() =>
      expect(mocks.fetchOperators).toHaveBeenCalledWith(
        expect.objectContaining({
          city: "Dhanmondi",
          division: "dhaka",
          district: "gazipur",
          page: 1,
        }),
        expect.anything(),
      ),
    );
  });

  it("passes every location and existing filter to the operator API", async () => {
    mocks.search =
      "q=heart&departmentId=670000000000000000000001&minFee=100&maxFee=200&city=Dhaka&division=dhaka&district=dhaka&sort=experienceYears&order=desc&page=2";
    render(<DoctorCatalog />);

    await screen.findByLabelText(/^division$/i);
    await waitFor(() =>
      expect(mocks.fetchOperators).toHaveBeenCalledWith(
        {
          q: "heart",
          departmentId: "670000000000000000000001",
          minFee: 100,
          maxFee: 200,
          city: "Dhaka",
          division: "dhaka",
          district: "dhaka",
          sort: "experienceYears",
          order: "desc",
          page: 2,
          limit: DOCTOR_PAGE_SIZE,
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });

  it("keeps existing pagination working while preserving location filters", async () => {
    const user = userEvent.setup();
    mocks.search = "division=dhaka&district=dhaka";
    mocks.fetchOperators.mockResolvedValue({
      items: [OPERATOR],
      pagination: {
        page: 1,
        limit: DOCTOR_PAGE_SIZE,
        totalItems: 13,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      },
    });
    render(<DoctorCatalog />);

    expect(await screen.findByText(/page 1 of 2/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    expect(mocks.push).toHaveBeenCalledWith(
      "/doctors?division=dhaka&district=dhaka&page=2",
      { scroll: false },
    );
  });
});
