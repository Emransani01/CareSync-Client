import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  send: vi.fn(),
  remove: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}));

vi.mock("@/lib/api/ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/ai")>();
  return {
    ...actual,
    listMyAIConversations: (...args: unknown[]) => mocks.list(...args),
    getMyAIConversation: (...args: unknown[]) => mocks.get(...args),
    createAIConversation: (...args: unknown[]) => mocks.create(...args),
    sendAIMessage: (...args: unknown[]) => mocks.send(...args),
    deleteMyAIConversation: (...args: unknown[]) => mocks.remove(...args),
  };
});

import { AiChat } from "@/features/ai/components/ai-chat";

const CONVERSATION_ID = "680000000000000000000501";
const OTHER_ID = "680000000000000000000502";

function summary(id: string, title: string) {
  return {
    id,
    userId: "680000000000000000000301",
    title,
    messageCount: 2,
    lastMessageAt: "2026-08-02T10:00:00.000Z",
    createdAt: "2026-08-02T09:00:00.000Z",
    updatedAt: "2026-08-02T10:00:00.000Z",
  };
}

function conversation(id: string, title: string) {
  return {
    ...summary(id, title),
    messages: [
      {
        id: "msg-1",
        role: "user" as const,
        content: "Synthetic private question",
        safetyFlags: [],
        disclaimerShown: true,
        emergencyDetected: false,
        createdAt: "2026-08-02T09:00:00.000Z",
      },
    ],
  };
}

beforeEach(() => {
  mocks.list.mockReset();
  mocks.get.mockReset();
  mocks.create.mockReset();
  mocks.send.mockReset();
  mocks.remove.mockReset();
  mocks.toastSuccess.mockReset();
  mocks.toastError.mockReset();
  mocks.list.mockResolvedValue({
    items: [
      summary(CONVERSATION_ID, "Synthetic active chat"),
      summary(OTHER_ID, "Synthetic other chat"),
    ],
    pagination: {
      page: 1,
      limit: 20,
      totalItems: 2,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  });
  mocks.get.mockResolvedValue(
    conversation(CONVERSATION_ID, "Synthetic active chat"),
  );
});

describe("AI conversation deletion", () => {
  it("requires explicit confirmation before calling the delete API", async () => {
    const user = userEvent.setup();
    render(<AiChat />);

    expect(
      await screen.findByText("Synthetic active chat"),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Delete conversation Synthetic active chat",
      }),
    );
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Permanently delete this conversation/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Keep conversation" }),
    );
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(
      screen.queryByText(/Permanently delete this conversation/i),
    ).not.toBeInTheDocument();
  });

  it("deletes an owned conversation, clears the active chat, and reports errors", async () => {
    const user = userEvent.setup();
    mocks.remove.mockResolvedValueOnce({
      conversationId: CONVERSATION_ID,
      deleted: true,
    });
    render(<AiChat />);

    await user.click(
      await screen.findByRole("button", {
        name: /^Synthetic active chat/,
      }),
    );
    expect(await screen.findByText("Synthetic private question")).toBeInTheDocument();

    mocks.list.mockResolvedValueOnce({
      items: [summary(OTHER_ID, "Synthetic other chat")],
      pagination: {
        page: 1,
        limit: 20,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    await user.click(
      screen.getByRole("button", {
        name: "Delete conversation Synthetic active chat",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Delete permanently" }),
    );

    await waitFor(() =>
      expect(mocks.remove).toHaveBeenCalledWith(CONVERSATION_ID, "test-token"),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Conversation deleted",
      expect.objectContaining({
        description: "Its messages were permanently removed.",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Synthetic private question")).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByText("Synthetic active chat"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Synthetic other chat")).toBeInTheDocument();

    mocks.remove.mockRejectedValueOnce(new Error("Conversation not found."));
    await user.click(
      screen.getByRole("button", {
        name: "Delete conversation Synthetic other chat",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Delete permanently" }),
    );
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(screen.getByText("Synthetic other chat")).toBeInTheDocument();
  });
});
