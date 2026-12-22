import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

import { ApiError } from "@/lib/api/client";

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn<() => string | null>(),
  getAuthGeneration: vi.fn<() => number>(),
  refresh: vi.fn(),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => mocks,
}));

import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

beforeEach(() => {
  mocks.getAccessToken.mockReset();
  mocks.getAuthGeneration.mockReset();
  mocks.getAuthGeneration.mockReturnValue(1);
  mocks.refresh.mockReset();
});

describe("useAuthorizedRequest", () => {
  it("runs the operation with the current token", async () => {
    mocks.getAccessToken.mockReturnValue("token-1");
    const operation = vi.fn(async (token: string) => `result-${token}`);
    const { result } = renderHook(() => useAuthorizedRequest());

    await expect(result.current(operation)).resolves.toBe("result-token-1");
    expect(operation).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("refreshes once and retries after a 401", async () => {
    let currentToken = "expired-token";
    mocks.getAccessToken.mockImplementation(() => currentToken);
    mocks.refresh.mockImplementation(async () => {
      currentToken = "fresh-token";
      return { id: "user-1" };
    });
    const operation = vi.fn(async (token: string) => {
      if (token === "expired-token") {
        throw new ApiError(401, "AUTH_INVALID_TOKEN", "Expired.");
      }
      return `result-${token}`;
    });
    const { result } = renderHook(() => useAuthorizedRequest());

    await expect(result.current(operation)).resolves.toBe("result-fresh-token");
    expect(operation).toHaveBeenCalledTimes(2);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("reuses a token refreshed by another request instead of refreshing again", async () => {
    mocks.getAccessToken
      .mockReturnValueOnce("expired-token")
      .mockReturnValue("fresh-token");
    const operation = vi.fn(async (token: string) => {
      if (token === "expired-token") {
        throw new ApiError(401, "AUTH_INVALID_TOKEN", "Expired.");
      }
      return `result-${token}`;
    });
    const { result } = renderHook(() => useAuthorizedRequest());

    await expect(result.current(operation)).resolves.toBe("result-fresh-token");
    expect(operation).toHaveBeenCalledTimes(2);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("does not retry under a different login session's token", async () => {
    let currentToken = "expired-token";
    let generation = 1;
    mocks.getAccessToken.mockImplementation(() => currentToken);
    mocks.getAuthGeneration.mockImplementation(() => generation);
    const original = new ApiError(401, "AUTH_INVALID_TOKEN", "Expired.");
    const operation = vi.fn(async (token: string) => {
      if (token === "expired-token") {
        currentToken = "other-session-token";
        generation = 2;
        throw original;
      }
      return `result-${token}`;
    });
    const { result } = renderHook(() => useAuthorizedRequest());

    await expect(result.current(operation)).rejects.toBe(original);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("does not start a refresh after the access token has been cleared", async () => {
    mocks.getAccessToken
      .mockReturnValueOnce("expired-token")
      .mockReturnValue(null);
    mocks.refresh.mockResolvedValue({ id: "user-1" });
    const original = new ApiError(401, "AUTH_INVALID_TOKEN", "Expired.");
    const operation = vi.fn(async () => {
      throw original;
    });
    const { result } = renderHook(() => useAuthorizedRequest());

    await expect(result.current(operation)).rejects.toBe(original);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("does not retry 403 or other errors", async () => {
    mocks.getAccessToken.mockReturnValue("token-1");
    for (const error of [
      new ApiError(403, "AUTH_FORBIDDEN", "Forbidden."),
      new ApiError(500, "INTERNAL_SERVER_ERROR", "Boom."),
    ]) {
      const operation = vi.fn(async () => {
        throw error;
      });
      const { result } = renderHook(() => useAuthorizedRequest());
      await expect(result.current(operation)).rejects.toBe(error);
      expect(operation).toHaveBeenCalledTimes(1);
    }
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("keeps the original error when refresh fails", async () => {
    mocks.getAccessToken.mockReturnValue("expired-token");
    mocks.refresh.mockResolvedValue(null);
    const original = new ApiError(401, "AUTH_INVALID_TOKEN", "Expired.");
    const operation = vi.fn(async () => {
      throw original;
    });
    const { result } = renderHook(() => useAuthorizedRequest());

    await expect(result.current(operation)).rejects.toBe(original);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("fails fast without an access token", async () => {
    mocks.getAccessToken.mockReturnValue(null);
    const operation = vi.fn(async () => "never");
    const { result } = renderHook(() => useAuthorizedRequest());

    await expect(result.current(operation)).rejects.toMatchObject({
      status: 401,
      code: "AUTH_REQUIRED",
    });
    expect(operation).not.toHaveBeenCalled();
  });
});
