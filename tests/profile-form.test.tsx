import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  uploadAvatar: vi.fn(),
  updateProfile: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => ({
    user: {
      id: "680000000000000000000001",
      name: "Synthetic Patient",
      email: "patient@example.test",
      role: "patient",
      status: "active",
      emailVerified: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    uploadAvatar: mocks.uploadAvatar,
    updateProfile: mocks.updateProfile,
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { ProfileForm } from "@/features/profile/components/profile-form";

beforeEach(() => {
  for (const mock of [
    mocks.uploadAvatar,
    mocks.updateProfile,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
});

describe("profile form", () => {
  it("uploads a selected avatar file and previews the returned URL", async () => {
    const user = userEvent.setup();
    mocks.uploadAvatar.mockResolvedValue(
      "https://images.example.test/new-avatar.png",
    );
    const { container } = render(<ProfileForm />);

    const input = container.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error("Expected a file input.");
    }
    const file = new File(["image"], "avatar.png", { type: "image/png" });
    await user.upload(input, file);

    await waitFor(() =>
      expect(mocks.uploadAvatar).toHaveBeenCalledWith(file),
    );
    expect(
      (screen.getByLabelText(/profile image url/i) as HTMLInputElement).value,
    ).toBe("https://images.example.test/new-avatar.png");
  });

  it("saves the editable profile fields with the existing payload shape", async () => {
    const user = userEvent.setup();
    mocks.updateProfile.mockResolvedValue(undefined);
    render(<ProfileForm />);

    const name = screen.getByLabelText(/^full name/i);
    await user.clear(name);
    await user.type(name, "Updated Patient");
    await user.type(
      screen.getByLabelText(/^phone number/i),
      "+8801700000000",
    );
    await user.type(screen.getByLabelText(/^bio/i), "Updated bio");
    await user.click(
      screen.getByRole("button", { name: /save changes/i }),
    );

    await waitFor(() =>
      expect(mocks.updateProfile).toHaveBeenCalledWith({
        name: "Updated Patient",
        phone: "+8801700000000",
        bio: "Updated bio",
        avatarUrl: null,
      }),
    );
  });
});
