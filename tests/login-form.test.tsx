import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  search: "",
  login: vi.fn(),
  loginWithGoogle: vi.fn(),
  auth: {
    status: "unauthenticated" as string,
    user: null as null | { role: string; name: string },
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
    login: mocks.login,
    loginWithGoogle: mocks.loginWithGoogle,
    status: mocks.auth.status,
    user: mocks.auth.user,
  }),
}));

import { LoginForm } from "@/features/auth/login-form";

const OPERATOR_ID = "680000000000000000000401";
const BOOKING_PATH = `/appointments?operatorId=${OPERATOR_ID}`;
const ENCODED_BOOKING = encodeURIComponent(BOOKING_PATH);

beforeEach(() => {
  mocks.replace.mockReset();
  mocks.login.mockReset();
  mocks.loginWithGoogle.mockReset();
  mocks.search = `next=${ENCODED_BOOKING}`;
  mocks.auth.status = "unauthenticated";
  mocks.auth.user = null;
});

describe("LoginForm booking context", () => {
  it("renders the required email, password, and Google sign-in controls", () => {
    render(<LoginForm />);

    expect(screen.getByLabelText(/^email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /continue with google/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^sign in$/i }),
    ).toBeInTheDocument();
  });

  it("preserves the booking next path in the single signup link", () => {
    render(<LoginForm />);

    expect(
      screen.getByRole("link", { name: "Create New Account" }),
    ).toHaveAttribute(
      "href",
      `/register/patient?next=${ENCODED_BOOKING}`,
    );
    expect(
      screen.queryByRole("link", { name: "Create a patient account" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Register as an operator" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Not a member?")).toBeInTheDocument();
  });

  it("returns a signed-in patient to the booking URL with operatorId", async () => {
    const user = userEvent.setup();
    mocks.login.mockResolvedValue({
      name: "Synthetic Patient",
      role: "patient",
    });
    render(<LoginForm />);

    await user.type(
      screen.getByLabelText(/^email address/i),
      "patient@example.test",
    );
    await user.type(
      screen.getByLabelText(/^password/i),
      "Synthetic-Password1!",
    );
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(BOOKING_PATH),
    );
    expect(mocks.login).toHaveBeenCalledWith({
      email: "patient@example.test",
      password: "Synthetic-Password1!",
    });
  });

  it("drops an unsafe next path and falls back to the role dashboard", async () => {
    const user = userEvent.setup();
    mocks.search = "next=%2F%2Fevil.example";
    mocks.login.mockResolvedValue({
      name: "Synthetic Doctor",
      role: "operator",
    });
    render(<LoginForm />);

    expect(
      screen.getByRole("link", { name: "Create New Account" }),
    ).toHaveAttribute("href", "/register/patient");

    await user.type(
      screen.getByLabelText(/^email address/i),
      "doctor@example.test",
    );
    await user.type(
      screen.getByLabelText(/^password/i),
      "Synthetic-Password1!",
    );
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/operator"),
    );
  });
});
