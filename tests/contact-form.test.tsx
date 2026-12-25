import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createTicket: vi.fn(),
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  auth: {
    user: null as { id: string; name: string; email: string } | null,
    accessToken: null as string | null,
    isAuthenticated: false,
    status: "ready",
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("sonner", () => ({
  toast: {
    info: (...args: unknown[]) => mocks.toastInfo(...args),
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("@/lib/api/support", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/support")>();
  return {
    ...actual,
    createSupportTicket: (...args: unknown[]) => mocks.createTicket(...args),
  };
});

import { ApiError } from "@/lib/api/client";
import type { SupportTicket } from "@/lib/api/support";
import { ContactForm } from "@/features/contact/components/contact-form";

const TICKET: SupportTicket = {
  id: "680000000000000000000901",
  userId: "680000000000000000000301",
  subject: "Booking question",
  status: "open",
  priority: "medium",
  messages: [
    {
      id: "680000000000000000000902",
      senderId: "680000000000000000000301",
      senderRole: "patient",
      content: "How do I reschedule my appointment?",
      createdAt: "2026-08-01T08:00:00.000Z",
    },
  ],
  messageCount: 1,
  createdAt: "2026-08-01T08:00:00.000Z",
  updatedAt: "2026-08-01T08:00:00.000Z",
};

function signedOut() {
  mocks.auth.user = null;
  mocks.auth.accessToken = null;
  mocks.auth.isAuthenticated = false;
  mocks.auth.status = "ready";
}

function signedIn() {
  mocks.auth.user = {
    id: "680000000000000000000301",
    name: "Synthetic Patient",
    email: "patient@example.test",
  };
  mocks.auth.accessToken = "test-token";
  mocks.auth.isAuthenticated = true;
  mocks.auth.status = "ready";
}

beforeEach(() => {
  mocks.push.mockReset();
  mocks.createTicket.mockReset();
  mocks.toastInfo.mockReset();
  mocks.toastSuccess.mockReset();
  mocks.toastError.mockReset();
  signedOut();
});

describe("contact support form", () => {
  it("shows client-side validation errors without redirecting or calling the API", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.click(
      screen.getByRole("button", { name: "Sign in to submit" }),
    );

    expect(screen.getByText("Name is required.")).toBeInTheDocument();
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Subject is required.")).toBeInTheDocument();
    expect(screen.getByText("Message is required.")).toBeInTheDocument();
    expect(mocks.createTicket).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("routes anonymous visitors to sign in instead of faking a ticket submission", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.type(screen.getByLabelText(/^Name/), "Synthetic Patient");
    await user.type(screen.getByLabelText(/^Email/), "patient@example.test");
    await user.type(screen.getByLabelText(/^Subject/), "Booking question");
    await user.type(
      screen.getByLabelText(/^Message/),
      "How do I reschedule my appointment?",
    );
    await user.click(
      screen.getByRole("button", { name: "Sign in to submit" }),
    );

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        `/login?next=${encodeURIComponent("/contact")}`,
      ),
    );
    expect(mocks.createTicket).not.toHaveBeenCalled();
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      "Sign in to submit a support ticket",
      expect.any(Object),
    );
  });

  it("submits an authenticated ticket and shows the server reference", async () => {
    signedIn();
    mocks.createTicket.mockResolvedValue(TICKET);
    const user = userEvent.setup();
    render(<ContactForm />);

    const nameInput = screen.getByLabelText(/^Name/);
    const emailInput = screen.getByLabelText(/^Email/);
    expect(nameInput).toHaveValue("Synthetic Patient");
    expect(nameInput).toHaveAttribute("readonly");
    expect(emailInput).toHaveValue("patient@example.test");
    expect(emailInput).toHaveAttribute("readonly");

    await user.type(screen.getByLabelText(/^Subject/), "  Booking question  ");
    await user.type(
      screen.getByLabelText(/^Message/),
      "How do I reschedule my appointment?",
    );
    await user.click(
      screen.getByRole("button", { name: "Submit support ticket" }),
    );

    await waitFor(() =>
      expect(mocks.createTicket).toHaveBeenCalledWith(
        {
          subject: "Booking question",
          message: "How do I reschedule my appointment?",
        },
        "test-token",
      ),
    );

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Support ticket submitted");
    expect(status).toHaveTextContent(TICKET.id);
    expect(status).toHaveTextContent("open");
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Support ticket submitted",
      expect.objectContaining({ description: `Reference ${TICKET.id}` }),
    );

    await user.click(
      screen.getByRole("button", { name: "Send another message" }),
    );
    expect(
      screen.getByRole("heading", { name: "Send us a message" }),
    ).toBeInTheDocument();
  });

  it("surfaces server field details and a general error when submission fails", async () => {
    signedIn();
    mocks.createTicket.mockRejectedValue(
      new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
        {
          path: "subject",
          code: "too_big",
          message: "Subject is not allowed.",
        },
      ]),
    );
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.type(screen.getByLabelText(/^Subject/), "Booking question");
    await user.type(
      screen.getByLabelText(/^Message/),
      "How do I reschedule my appointment?",
    );
    await user.click(
      screen.getByRole("button", { name: "Submit support ticket" }),
    );

    const alerts = await screen.findAllByRole("alert");
    expect(
      alerts.some((alert) =>
        alert.textContent?.includes("Request validation failed."),
      ),
    ).toBe(true);
    expect(
      alerts.some((alert) => alert.textContent?.includes("Subject is not allowed.")),
    ).toBe(true);
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Support ticket could not be submitted",
      expect.objectContaining({ description: "Request validation failed." }),
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("prevents duplicate submissions while a ticket request is pending", async () => {
    signedIn();
    let resolveTicket!: (ticket: SupportTicket) => void;
    mocks.createTicket.mockImplementation(
      () =>
        new Promise<SupportTicket>((resolve) => {
          resolveTicket = resolve;
        }),
    );
    const user = userEvent.setup();
    render(<ContactForm />);

    await user.type(screen.getByLabelText(/^Subject/), "Booking question");
    await user.type(
      screen.getByLabelText(/^Message/),
      "How do I reschedule my appointment?",
    );
    const submit = screen.getByRole("button", {
      name: "Submit support ticket",
    });
    await user.click(submit);

    await waitFor(() => expect(mocks.createTicket).toHaveBeenCalledTimes(1));
    const pendingButton = screen.getByRole("button", { name: "Submitting…" });
    expect(pendingButton).toBeDisabled();
    expect(pendingButton).toHaveAttribute("aria-busy", "true");

    // A second form submission must be ignored by the in-flight guard, not just
    // by the disabled button.
    const form = submit.closest("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    fireEvent.submit(form!);
    expect(mocks.createTicket).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveTicket(TICKET);
    });
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Support ticket submitted");
    expect(mocks.createTicket).toHaveBeenCalledTimes(1);
  });
});
