import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  search: "",
  registerPatient: vi.fn(),
  registerOperator: vi.fn(),
  uploadAvatar: vi.fn(),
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
    uploadAvatar: mocks.uploadAvatar,
    status: mocks.auth.status,
    user: mocks.auth.user,
  }),
}));

vi.mock("@/lib/api/discovery", () => ({
  fetchDepartments: (...args: unknown[]) => mocks.fetchDepartments(...args),
}));

import { OperatorRegistrationForm } from "@/features/auth/operator-registration-form";
import { PatientRegistrationForm } from "@/features/auth/patient-registration-form";
import { PROFILE_IMAGE_MAX_BYTES } from "@/lib/api/uploads";

const PASSWORD = "Synthetic-Password1!";
const PATIENT_IMAGE_URL = "https://images.example.test/patient.png";

function fileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("Expected a file input.");
  }
  return input;
}

function previewSrc(container: HTMLElement): string | null {
  const image = container.querySelector("img");
  return image?.getAttribute("src") ?? null;
}

async function fillPatientCredentials(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^full name/i), "Synthetic Patient");
  await user.type(
    screen.getByLabelText(/^email address/i),
    "patient@example.test",
  );
  await user.type(screen.getByLabelText(/^password/i), PASSWORD);
  await user.type(screen.getByLabelText(/^confirm password/i), PASSWORD);
}

beforeEach(() => {
  for (const mock of [
    mocks.replace,
    mocks.registerPatient,
    mocks.registerOperator,
    mocks.uploadAvatar,
    mocks.fetchDepartments,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
  mocks.fetchDepartments.mockResolvedValue({
    items: [
      {
        id: "670000000000000000000001",
        name: "Cardiology",
        slug: "cardiology",
      },
    ],
  });
  mocks.search = "";
  mocks.auth.status = "unauthenticated";
  mocks.auth.user = null;
});

describe("registration profile image", () => {
  it("previews a device image, registers without a local URL, then uploads it", async () => {
    const user = userEvent.setup();
    mocks.registerPatient.mockResolvedValue({
      name: "Synthetic Patient",
      role: "patient",
    });
    mocks.uploadAvatar.mockResolvedValue(
      "https://images.example.test/uploaded.png",
    );
    const { container } = render(<PatientRegistrationForm />);

    await fillPatientCredentials(user);
    const file = new File(["image-bytes"], "avatar.png", {
      type: "image/png",
    });
    await user.upload(fileInput(container), file);

    // The preview is a local data URL, and the file takes precedence.
    await waitFor(() =>
      expect(previewSrc(container)).toMatch(/^data:image\/png;base64,/),
    );
    expect(
      screen.getByRole("button", { name: /change image/i }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Create patient account" }),
    );

    await waitFor(() => expect(mocks.uploadAvatar).toHaveBeenCalledWith(file));
    // The local preview URL is never submitted as the permanent avatar.
    expect(mocks.registerPatient).toHaveBeenCalledWith({
      name: "Synthetic Patient",
      email: "patient@example.test",
      password: PASSWORD,
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Welcome to CareSync, Synthetic Patient.",
    );
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/patient");
  });

  it("restores the URL preview when the selected device image is removed", async () => {
    const user = userEvent.setup();
    const { container } = render(<PatientRegistrationForm />);

    await user.type(
      screen.getByLabelText(/^profile image url/i),
      PATIENT_IMAGE_URL,
    );
    await waitFor(() =>
      expect(previewSrc(container)).toBe(PATIENT_IMAGE_URL),
    );

    await user.upload(
      fileInput(container),
      new File(["image-bytes"], "avatar.webp", { type: "image/webp" }),
    );
    await waitFor(() =>
      expect(previewSrc(container)).toMatch(/^data:image\/webp;base64,/),
    );

    await user.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(previewSrc(container)).toBe(PATIENT_IMAGE_URL));
  });

  it("keeps the created account when the device image upload fails", async () => {
    const user = userEvent.setup();
    mocks.registerPatient.mockResolvedValue({
      name: "Synthetic Patient",
      role: "patient",
    });
    mocks.uploadAvatar.mockRejectedValue(new Error("Synthetic upload failure"));
    const { container } = render(<PatientRegistrationForm />);

    await fillPatientCredentials(user);
    const file = new File(["image-bytes"], "avatar.jpg", {
      type: "image/jpeg",
    });
    await user.upload(fileInput(container), file);
    await user.click(
      screen.getByRole("button", { name: "Create patient account" }),
    );

    await waitFor(() => expect(mocks.uploadAvatar).toHaveBeenCalledWith(file));
    expect(mocks.registerPatient).toHaveBeenCalledWith({
      name: "Synthetic Patient",
      email: "patient@example.test",
      password: PASSWORD,
    });
    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Welcome to CareSync, Synthetic Patient.",
      );
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Profile image upload failed",
        {
          description:
            "Your account was created successfully. You can add a profile image later.",
        },
      );
    });
    expect(JSON.stringify(mocks.toastError.mock.calls)).not.toContain(
      "Synthetic upload failure",
    );
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/patient");
  });

  it("rejects unsupported image types and oversized files", async () => {
    const { container } = render(<PatientRegistrationForm />);
    const input = fileInput(container);

    const gif = new File(["gif"], "avatar.gif", { type: "image/gif" });
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [gif],
    });
    fireEvent.change(input);

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Unsupported image type", {
        description: "Choose a JPEG, PNG, or WebP image.",
      }),
    );

    const huge = new File(["image"], "huge.png", { type: "image/png" });
    Object.defineProperty(huge, "size", {
      value: PROFILE_IMAGE_MAX_BYTES + 1,
    });
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [huge],
    });
    fireEvent.change(input);

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Image is too large", {
        description: "The image must be 5 MB or smaller.",
      }),
    );
    expect(
      screen.queryByRole("button", { name: /change image/i }),
    ).not.toBeInTheDocument();
  });

  it("uploads a device-selected operator image after registration", async () => {
    const user = userEvent.setup();
    mocks.registerOperator.mockResolvedValue({
      name: "Synthetic Doctor",
      role: "operator",
    });
    mocks.uploadAvatar.mockResolvedValue(
      "https://images.example.test/uploaded-doctor.png",
    );
    const { container } = render(<OperatorRegistrationForm />);

    const department = screen.getByLabelText(/^department/i);
    await waitFor(() => expect(department).toBeEnabled());
    await user.selectOptions(department, "670000000000000000000001");
    await user.type(screen.getByLabelText(/^full name/i), "Synthetic Doctor");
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

    const file = new File(["image-bytes"], "doctor.png", {
      type: "image/png",
    });
    await user.upload(fileInput(container), file);
    await user.click(
      screen.getByRole("button", { name: "Create operator account" }),
    );

    await waitFor(() => expect(mocks.uploadAvatar).toHaveBeenCalledWith(file));
    expect(mocks.registerOperator).toHaveBeenCalledWith({
      name: "Synthetic Doctor",
      email: "doctor@example.test",
      password: PASSWORD,
      licenseNumber: "BMDC-12345",
      departmentId: "670000000000000000000001",
    });
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/operator");
  });
});
