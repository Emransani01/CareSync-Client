import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  activate: vi.fn(),
  deactivate: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/admin-departments", () => ({
  listDepartmentsForAdmin: (...args: unknown[]) => mocks.list(...args),
  createDepartment: (...args: unknown[]) => mocks.create(...args),
  updateDepartment: (...args: unknown[]) => mocks.update(...args),
  activateDepartment: (...args: unknown[]) => mocks.activate(...args),
  deactivateDepartment: (...args: unknown[]) => mocks.deactivate(...args),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

import { AdminDepartments } from "@/features/dashboard/admin/departments/admin-departments";

const DEPARTMENT = {
  id: "670000000000000000000001",
  name: "Cardiology",
  slug: "cardiology",
  description: "Heart and cardiovascular care",
  icon: "heart-pulse",
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const LIST_RESULT = {
  items: [DEPARTMENT],
  pagination: {
    page: 1,
    limit: 10,
    totalItems: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
};

beforeEach(() => {
  for (const mock of [
    mocks.list,
    mocks.create,
    mocks.update,
    mocks.activate,
    mocks.deactivate,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
  mocks.list.mockResolvedValue(LIST_RESULT);
});

describe("admin department management", () => {
  it("lists departments and sends the search filter to the API", async () => {
    const user = userEvent.setup();
    render(<AdminDepartments />);

    expect(await screen.findByText("Cardiology")).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(
      { page: 1, limit: 10 },
      "test-token",
      expect.objectContaining({ signal: expect.anything() }),
    );

    await user.type(screen.getByLabelText("Search"), "cardio");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith(
        { q: "cardio", page: 1, limit: 10 },
        "test-token",
        expect.objectContaining({ signal: expect.anything() }),
      ),
    );
  });

  it("shows the empty state when no departments match", async () => {
    mocks.list.mockResolvedValue({
      items: [],
      pagination: { ...LIST_RESULT.pagination, totalItems: 0, totalPages: 0 },
    });
    render(<AdminDepartments />);

    expect(
      await screen.findByText("No departments match these filters"),
    ).toBeInTheDocument();
  });

  it("shows a retryable error when the list request fails", async () => {
    mocks.list.mockRejectedValue(new Error("Synthetic API failure"));
    render(<AdminDepartments />);

    expect(
      await screen.findByText("Departments could not be loaded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Synthetic API failure")).toBeInTheDocument();
  });

  it("creates a department from the form", async () => {
    const user = userEvent.setup();
    mocks.create.mockResolvedValue({ ...DEPARTMENT, name: "Neurology" });
    render(<AdminDepartments />);
    await screen.findByText("Cardiology");

    await user.type(screen.getByLabelText("Name"), "Neurology");
    await user.click(
      screen.getByRole("button", { name: /create department/i }),
    );

    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith(
        { name: "Neurology" },
        "test-token",
      ),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Department created");
  });

  it("validates the form before calling the API", async () => {
    const user = userEvent.setup();
    render(<AdminDepartments />);
    await screen.findByText("Cardiology");

    await user.click(
      screen.getByRole("button", { name: /create department/i }),
    );

    expect(
      await screen.findByText("Department name is required."),
    ).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("deactivates a department only after inline confirmation", async () => {
    const user = userEvent.setup();
    mocks.deactivate.mockResolvedValue({ ...DEPARTMENT, isActive: false });
    render(<AdminDepartments />);
    await screen.findByText("Cardiology");

    await user.click(screen.getByRole("button", { name: /^deactivate$/i }));
    expect(mocks.deactivate).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: /^deactivate department$/i }),
    );

    await waitFor(() =>
      expect(mocks.deactivate).toHaveBeenCalledWith(
        DEPARTMENT.id,
        "",
        "test-token",
      ),
    );
  });

  it("prevents duplicate department creation while the request is pending", async () => {
    const user = userEvent.setup();
    let resolveCreate!: (value: typeof DEPARTMENT) => void;
    mocks.create.mockImplementation(
      () =>
        new Promise<typeof DEPARTMENT>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    render(<AdminDepartments />);
    await screen.findByText("Cardiology");

    await user.type(screen.getByLabelText("Name"), "Neurology");
    const submit = screen.getByRole("button", {
      name: /create department/i,
    });
    const form = submit.closest("form");
    expect(form).not.toBeNull();

    await user.click(submit);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    const pending = screen.getByRole("button", { name: "Creating…" });
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute("aria-busy", "true");

    fireEvent.submit(form!);
    fireEvent.submit(form!);
    expect(mocks.create).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate({ ...DEPARTMENT, id: "670000000000000000000002", name: "Neurology" });
    });
    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Department created"),
    );
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
});
