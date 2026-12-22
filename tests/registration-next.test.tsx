import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  search: "",
  registerPatient: vi.fn(),
  registerOperator: vi.fn(),
  fetchDepartments: vi.fn(),
  auth: {
    status: "unauthenticated" as string,
    user: null as null | { role: string },
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({
    registerPatient: mocks.registerPatient,
    registerOperator: mocks.registerOperator,
    status: mocks.auth.status,
    user: mocks.auth.user,
  }),
}));

vi.mock("@/lib/api/discovery", () => ({
  fetchDepartments: (...args: unknown[]) => mocks.fetchDepartments(...args),
}));

import { OperatorRegistrationForm } from "@/features/auth/operator-registration-form";
import { PatientRegistrationForm } from "@/features/auth/patient-registration-form";

const OPERATOR_ID = "680000000000000000000401";
const BOOKING_PATH = `/appointments?operatorId=${OPERATOR_ID}`;
const ENCODED_BOOKING = encodeURIComponent(BOOKING_PATH);
const PASSWORD = "Synthetic-Password1!";

beforeEach(() => {
  mocks.replace.mockReset();
  mocks.registerPatient.mockReset();
  mocks.registerOperator.mockReset();
  mocks.fetchDepartments.mockReset();
  mocks.fetchDepartments.mockResolvedValue({
    items: [
      {
        id: "670000000000000000000001",
        name: "Cardiology",
        slug: "cardiology",
      },
    ],
  });
  mocks.search = `next=${ENCODED_BOOKING}`;
  mocks.auth.status = "unauthenticated";
  mocks.auth.user = null;
});

describe("registration booking context", () => {
  it("preserves next through patient registration links and returns to booking after sign-up", async () => {
    const user = userEvent.setup();
    mocks.registerPatient.mockResolvedValue({
      name: "Synthetic Patient",
      role: "patient",
    });
    render(<PatientRegistrationForm />);

    expect(screen.getByRole("link", { name: "Patient" })).toHaveAttribute(
      "href",
      `/register/patient?next=${ENCODED_BOOKING}`,
    );
    expect(
      screen.getByRole("link", { name: "Doctor / Operator" }),
    ).toHaveAttribute(
      "href",
      `/register/operator?next=${ENCODED_BOOKING}`,
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      `/login?next=${ENCODED_BOOKING}`,
    );

    await user.type(
      screen.getByLabelText(/^full name/i),
      "Synthetic Patient",
    );
    await user.type(
      screen.getByLabelText(/^email address/i),
      "patient@example.test",
    );
    await user.type(screen.getByLabelText(/^password/i), PASSWORD);
    await user.type(screen.getByLabelText(/^confirm password/i), PASSWORD);
    await user.click(
      screen.getByRole("button", { name: "Create patient account" }),
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(BOOKING_PATH),
    );
    expect(mocks.registerPatient).toHaveBeenCalledWith({
      name: "Synthetic Patient",
      email: "patient@example.test",
      password: PASSWORD,
    });
  });

  it("preserves next through operator registration links but sends a new operator to the operator dashboard", async () => {
    const user = userEvent.setup();
    mocks.registerOperator.mockResolvedValue({
      name: "Synthetic Doctor",
      role: "operator",
    });
    render(<OperatorRegistrationForm />);

    expect(screen.getByRole("link", { name: "Patient" })).toHaveAttribute(
      "href",
      `/register/patient?next=${ENCODED_BOOKING}`,
    );
    expect(
      screen.getByRole("link", { name: "Doctor / Operator" }),
    ).toHaveAttribute(
      "href",
      `/register/operator?next=${ENCODED_BOOKING}`,
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      `/login?next=${ENCODED_BOOKING}`,
    );

    const department = screen.getByLabelText(/^department/i);
    await waitFor(() => expect(department).toBeEnabled());
    await user.selectOptions(department, "670000000000000000000001");
    await user.type(
      screen.getByLabelText(/^full name/i),
      "Synthetic Doctor",
    );
    await user.type(
      screen.getByLabelText(/^email address/i),
      "doctor@example.test",
    );
    await user.type(
      screen.getByLabelText(/^medical license number/i),
      "BMDC-12345",
    );
    await user.type(screen.getByLabelText(/^password/i), PASSWORD);
    await user.type(screen.getByLabelText(/^confirm password/i), PASSWORD);
    await user.click(
      screen.getByRole("button", { name: "Create operator account" }),
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/operator"),
    );
    expect(mocks.replace).not.toHaveBeenCalledWith(BOOKING_PATH);
    expect(mocks.registerOperator).toHaveBeenCalledWith({
      name: "Synthetic Doctor",
      email: "doctor@example.test",
      password: PASSWORD,
      licenseNumber: "BMDC-12345",
      departmentId: "670000000000000000000001",
    });
  });

  it("sends an already signed-in operator to their dashboard instead of the incoming booking next", async () => {
    mocks.auth.status = "authenticated";
    mocks.auth.user = { role: "operator" };
    render(<OperatorRegistrationForm />);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/operator"),
    );
    expect(mocks.replace).not.toHaveBeenCalledWith(BOOKING_PATH);
  });

  it("ignores an unsafe next path for operator registration and still sends the new operator to the dashboard", async () => {
    const user = userEvent.setup();
    mocks.search = "next=%2F%2Fevil.example";
    mocks.registerOperator.mockResolvedValue({
      name: "Synthetic Doctor",
      role: "operator",
    });
    render(<OperatorRegistrationForm />);

    expect(screen.getByRole("link", { name: "Patient" })).toHaveAttribute(
      "href",
      "/register/patient",
    );
    expect(
      screen.getByRole("link", { name: "Doctor / Operator" }),
    ).toHaveAttribute("href", "/register/operator");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );

    const department = screen.getByLabelText(/^department/i);
    await waitFor(() => expect(department).toBeEnabled());
    await user.selectOptions(department, "670000000000000000000001");
    await user.type(
      screen.getByLabelText(/^full name/i),
      "Synthetic Doctor",
    );
    await user.type(
      screen.getByLabelText(/^email address/i),
      "doctor@example.test",
    );
    await user.type(
      screen.getByLabelText(/^medical license number/i),
      "BMDC-12345",
    );
    await user.type(screen.getByLabelText(/^password/i), PASSWORD);
    await user.type(screen.getByLabelText(/^confirm password/i), PASSWORD);
    await user.click(
      screen.getByRole("button", { name: "Create operator account" }),
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/operator"),
    );
    expect(mocks.replace).not.toHaveBeenCalledWith("//evil.example");
  });

  it("drops an unsafe next path from patient registration links", () => {
    mocks.search = "next=%2F%2Fevil.example";
    render(<PatientRegistrationForm />);

    expect(screen.getByRole("link", { name: "Patient" })).toHaveAttribute(
      "href",
      "/register/patient",
    );
    expect(
      screen.getByRole("link", { name: "Doctor / Operator" }),
    ).toHaveAttribute("href", "/register/operator");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });
});
