import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@/lib/api/client";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  search: "",
  registerPatient: vi.fn(),
  registerOperator: vi.fn(),
  fetchDepartments: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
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
    success: mocks.toastSuccess,
    error: mocks.toastError,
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
  mocks.toastSuccess.mockReset();
  mocks.toastError.mockReset();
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
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Welcome to CareSync, Synthetic Patient.",
    );
  });

  it("shows a safe account-conflict toast when sign-up is rejected", async () => {
    const user = userEvent.setup();
    mocks.registerPatient.mockRejectedValue(
      new ApiError(
        409,
        "AUTH_EMAIL_ALREADY_REGISTERED",
        "Internal account conflict detail.",
      ),
    );
    render(<PatientRegistrationForm />);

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
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Could not create your account",
        {
          description:
            "An account with this email already exists. Try signing in instead.",
        },
      ),
    );
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(JSON.stringify(mocks.toastError.mock.calls)).not.toContain(
      "Internal account conflict detail.",
    );
  });

  it("submits the optional patient profile image URL", async () => {
    const user = userEvent.setup();
    mocks.registerPatient.mockResolvedValue({
      name: "Synthetic Patient",
      role: "patient",
    });
    render(<PatientRegistrationForm />);

    await user.type(
      screen.getByLabelText(/^full name/i),
      "Synthetic Patient",
    );
    await user.type(
      screen.getByLabelText(/^email address/i),
      "patient@example.test",
    );
    await user.type(
      screen.getByLabelText(/^profile image url/i),
      "https://images.example.test/avatar.png",
    );
    await user.type(screen.getByLabelText(/^password/i), PASSWORD);
    await user.type(screen.getByLabelText(/^confirm password/i), PASSWORD);
    await user.click(
      screen.getByRole("button", { name: "Create patient account" }),
    );

    await waitFor(() =>
      expect(mocks.registerPatient).toHaveBeenCalledWith({
        name: "Synthetic Patient",
        email: "patient@example.test",
        password: PASSWORD,
        avatarUrl: "https://images.example.test/avatar.png",
      }),
    );
  });

  it("blocks patient registration when the passwords do not match", async () => {
    const user = userEvent.setup();
    render(<PatientRegistrationForm />);

    await user.type(
      screen.getByLabelText(/^full name/i),
      "Synthetic Patient",
    );
    await user.type(
      screen.getByLabelText(/^email address/i),
      "patient@example.test",
    );
    await user.type(screen.getByLabelText(/^password/i), PASSWORD);
    await user.type(
      screen.getByLabelText(/^confirm password/i),
      "Different-Password1!",
    );
    await user.click(
      screen.getByRole("button", { name: "Create patient account" }),
    );

    expect(await screen.findByText("Passwords do not match.")).toBeInTheDocument();
    expect(mocks.registerPatient).not.toHaveBeenCalled();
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

  it("submits optional professional application details", async () => {
    const user = userEvent.setup();
    mocks.registerOperator.mockResolvedValue({
      name: "Synthetic Doctor",
      role: "operator",
    });
    render(<OperatorRegistrationForm />);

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
    await user.type(
      screen.getByLabelText(/^professional qualifications/i),
      "MBBS, FCPS",
    );
    await user.type(screen.getByLabelText(/^years of experience/i), "12");
    await user.type(
      screen.getByLabelText(/^professional bio/i),
      "Heart specialist",
    );
    await user.type(
      screen.getByLabelText(/^profile image url/i),
      "https://images.example.test/doctor.png",
    );
    await user.type(screen.getByLabelText(/^password/i), PASSWORD);
    await user.type(screen.getByLabelText(/^confirm password/i), PASSWORD);
    await user.click(
      screen.getByRole("button", { name: "Create operator account" }),
    );

    await waitFor(() =>
      expect(mocks.registerOperator).toHaveBeenCalledWith(
        expect.objectContaining({
          licenseNumber: "BMDC-12345",
          departmentId: "670000000000000000000001",
          qualifications: ["MBBS", "FCPS"],
          experienceYears: 12,
          bio: "Heart specialist",
          avatarUrl: "https://images.example.test/doctor.png",
        }),
      ),
    );
  });

  it("blocks operator registration when required fields are empty", async () => {
    const user = userEvent.setup();
    render(<OperatorRegistrationForm />);

    await waitFor(() =>
      expect(screen.getByLabelText(/^department/i)).toBeEnabled(),
    );
    await user.click(
      screen.getByRole("button", { name: "Create operator account" }),
    );

    expect(
      await screen.findByText("License number is required."),
    ).toBeInTheDocument();
    expect(screen.getByText("Select a department.")).toBeInTheDocument();
    expect(mocks.registerOperator).not.toHaveBeenCalled();
  });

  it("shows the department loading state until the API responds", async () => {
    let resolveDepartments!: (value: unknown) => void;
    mocks.fetchDepartments.mockReturnValue(
      new Promise((resolve) => {
        resolveDepartments = resolve;
      }),
    );
    render(<OperatorRegistrationForm />);

    expect(
      screen.getByRole("option", { name: /loading departments/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^department/i)).toBeDisabled();

    resolveDepartments({ items: [] });
    expect(
      await screen.findByRole("option", { name: /no departments available/i }),
    ).toBeInTheDocument();
  });

  it("disables department selection when no departments are configured", async () => {
    mocks.fetchDepartments.mockResolvedValue({ items: [] });
    render(<OperatorRegistrationForm />);

    expect(
      await screen.findByRole("option", { name: /no departments available/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^department/i)).toBeDisabled();
  });

  it("shows a retryable department error and reloads on retry", async () => {
    mocks.fetchDepartments
      .mockRejectedValueOnce(new Error("Synthetic network failure"))
      .mockResolvedValueOnce({
        items: [
          {
            id: "670000000000000000000001",
            name: "Cardiology",
            slug: "cardiology",
          },
        ],
      });
    const user = userEvent.setup();
    render(<OperatorRegistrationForm />);

    expect(
      await screen.findByText(/departments could not be loaded/i),
    ).toBeInTheDocument();
    // One inline error only; the retry control does not repeat the message.
    expect(
      screen.getAllByText(/departments could not be loaded/i),
    ).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() =>
      expect(mocks.fetchDepartments).toHaveBeenCalledTimes(2),
    );
    await waitFor(() =>
      expect(screen.getByLabelText(/^department/i)).toBeEnabled(),
    );
  });
});
