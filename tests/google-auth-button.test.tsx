import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  loginWithGoogle: vi.fn(),
  replace: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
    info: mocks.toastInfo,
  },
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({ loginWithGoogle: mocks.loginWithGoogle }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

import { GoogleAuthButton } from "@/components/auth/google-auth-button";

beforeEach(() => {
  mocks.loginWithGoogle.mockReset();
  mocks.replace.mockReset();
  mocks.toastSuccess.mockReset();
  mocks.toastError.mockReset();
  mocks.toastInfo.mockReset();
});

describe("GoogleAuthButton", () => {
  it("starts Google sign-in and redirects to the requested next path", async () => {
    const user = userEvent.setup();
    mocks.loginWithGoogle.mockResolvedValue({
      name: "Synthetic Patient",
      role: "patient",
    });
    render(<GoogleAuthButton nextPath="/appointments" />);

    await user.click(screen.getByRole("button", { name: /continue with google/i }));
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/appointments"),
    );
    expect(mocks.loginWithGoogle).toHaveBeenCalledTimes(1);
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Welcome, Synthetic Patient.",
    );
  });

  it("falls back to the role dashboard for an unsafe next path", async () => {
    const user = userEvent.setup();
    mocks.loginWithGoogle.mockResolvedValue({
      name: "Synthetic Doctor",
      role: "operator",
    });
    render(<GoogleAuthButton nextPath="//evil.example" />);

    await user.click(screen.getByRole("button", { name: /continue with google/i }));
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/operator"),
    );
  });

  it("does not redirect when the Google flow is cancelled", async () => {
    const user = userEvent.setup();
    mocks.loginWithGoogle.mockResolvedValue(null);
    render(<GoogleAuthButton />);

    await user.click(screen.getByRole("button", { name: /continue with google/i }));
    await waitFor(() => expect(mocks.loginWithGoogle).toHaveBeenCalled());
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      "Google sign-in was cancelled or closed.",
    );
  });

  it("shows a pending state and recovers after a failed Google flow", async () => {
    const user = userEvent.setup();
    let reject: ((error: Error) => void) | undefined;
    mocks.loginWithGoogle.mockImplementation(
      () =>
        new Promise((_resolve, rejectPromise) => {
          reject = rejectPromise;
        }),
    );
    render(<GoogleAuthButton />);

    const button = screen.getByRole("button", { name: /continue with google/i });
    await user.click(button);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /connecting to google/i }),
      ).toBeDisabled(),
    );

    reject?.(new Error("Sensitive provider implementation detail"));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /continue with google/i }),
      ).toBeEnabled(),
    );
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Google sign-in failed",
      {
        description:
          "We couldn't complete that request. Please check your connection and try again.",
      },
    );
    expect(JSON.stringify(mocks.toastError.mock.calls)).not.toContain(
      "Sensitive provider implementation detail",
    );
  });
});
