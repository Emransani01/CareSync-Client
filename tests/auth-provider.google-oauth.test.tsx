import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@/lib/api/client";
import { AuthProvider, useAuth } from "@/components/providers/auth-provider";

const PUBLIC_USER = {
  id: "680000000000000000000001",
  name: "Synthetic Patient",
  email: "patient@example.test",
  role: "patient",
  status: "active",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function authSuccessResponse(accessToken = "synthetic-access-token"): Response {
  return jsonResponse({
    success: true,
    data: {
      user: PUBLIC_USER,
      accessToken,
      tokenType: "Bearer",
      expiresIn: 900,
    },
  });
}

function unauthorizedResponse(): Response {
  return jsonResponse(
    {
      success: false,
      error: {
        code: "AUTH_INVALID_REFRESH_TOKEN",
        message: "Invalid or expired refresh session.",
      },
    },
    401,
  );
}

function Harness() {
  const auth = useAuth();
  const [googleError, setGoogleError] = useState("");
  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <span data-testid="user">{auth.user?.email ?? "none"}</span>
      <span data-testid="token">{auth.accessToken ?? "none"}</span>
      <span data-testid="google-error">{googleError}</span>
      <button
        type="button"
        onClick={() =>
          void auth.loginWithGoogle().catch((error: unknown) => {
            setGoogleError(error instanceof ApiError ? error.code : "unknown");
          })
        }
      >
        google
      </button>
    </div>
  );
}

async function renderHarness() {
  const user = userEvent.setup();
  render(
    <AuthProvider>
      <Harness />
    </AuthProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
  });
  return user;
}

describe("AuthProvider Google popup flow", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("supports the same-origin proxy path for popup OAuth and refresh", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
    const popup = { closed: false, close: vi.fn() } as unknown as Window;
    const openSpy = vi.fn(() => popup);
    vi.stubGlobal("open", openSpy);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `${window.location.origin}/api/v1/auth/refresh`) {
        return authSuccessResponse("proxy-access-token");
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = await renderHarness();
    await user.click(screen.getByRole("button", { name: "google" }));

    expect(openSpy).toHaveBeenCalledWith(
      "/api/v1/auth/google/start",
      "caresync-google-oauth",
      "popup=yes,width=520,height=680",
    );

    window.dispatchEvent(
      new MessageEvent("message", {
        origin: window.location.origin,
        source: popup,
        data: { type: "caresync:google-oauth", ok: true, mode: "login" },
      }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    });
    expect(screen.getByTestId("token")).toHaveTextContent("proxy-access-token");
    expect(fetchMock).toHaveBeenCalledWith(
      `${window.location.origin}/api/v1/auth/refresh`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("resolves session on trusted postMessage from the opened popup", async () => {
    const popup = { closed: false, close: vi.fn() } as unknown as Window;
    const openSpy = vi.fn(() => popup);
    vi.stubGlobal("open", openSpy);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/refresh")) {
        return authSuccessResponse("google-access-token");
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = await renderHarness();
    await user.click(screen.getByRole("button", { name: "google" }));

    expect(openSpy).toHaveBeenCalledWith(
      "http://localhost:5000/api/v1/auth/google/start",
      "caresync-google-oauth",
      "popup=yes,width=520,height=680",
    );

    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:5000",
        source: popup,
        data: { type: "caresync:google-oauth", ok: true, mode: "login" },
      }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("patient@example.test");
    expect(screen.getByTestId("token")).toHaveTextContent("google-access-token");
    expect(popup.close).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ignores untrusted origin, wrong source, and malformed messages", async () => {
    const popup = { closed: false, close: vi.fn() } as unknown as Window;
    const otherPopup = { closed: false, close: vi.fn() } as unknown as Window;
    vi.stubGlobal("open", vi.fn(() => popup));

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/refresh")) {
        return authSuccessResponse("should-not-be-used");
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = await renderHarness();
    await user.click(screen.getByRole("button", { name: "google" }));

    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "https://evil.example",
        source: popup,
        data: { type: "caresync:google-oauth", ok: true },
      }),
    );
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:5000",
        source: otherPopup,
        data: { type: "caresync:google-oauth", ok: true },
      }),
    );
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:5000",
        source: popup,
        data: { type: "other", ok: true },
      }),
    );
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:5000",
        source: popup,
        data: "not-an-object",
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(popup.close).not.toHaveBeenCalled();

    // Trusted failure message closes/finishes cleanly.
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:5000",
        source: popup,
        data: { type: "caresync:google-oauth", ok: false },
      }),
    );
    await waitFor(() => {
      expect(popup.close).toHaveBeenCalled();
    });
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
  });

  it("does not authenticate when refresh fails after a trusted success message", async () => {
    const popup = { closed: false, close: vi.fn() } as unknown as Window;
    vi.stubGlobal("open", vi.fn(() => popup));

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/refresh")) {
        return unauthorizedResponse();
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = await renderHarness();
    await user.click(screen.getByRole("button", { name: "google" }));

    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:5000",
        source: popup,
        data: { type: "caresync:google-oauth", ok: true, mode: "login" },
      }),
    );

    await waitFor(() => {
      expect(popup.close).toHaveBeenCalled();
    });
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    expect(screen.getByTestId("user")).toHaveTextContent("none");
  });

  it("preserves a safe provider error code from the trusted callback", async () => {
    const popup = { closed: false, close: vi.fn() } as unknown as Window;
    vi.stubGlobal("open", vi.fn(() => popup));
    vi.stubGlobal("fetch", vi.fn());

    const user = await renderHarness();
    await user.click(screen.getByRole("button", { name: "google" }));
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: "http://localhost:5000",
        source: popup,
        data: {
          type: "caresync:google-oauth",
          ok: false,
          code: "AUTH_OAUTH_DENIED",
        },
      }),
    );

    await waitFor(() =>
      expect(screen.getByTestId("google-error")).toHaveTextContent(
        "AUTH_OAUTH_DENIED",
      ),
    );
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    expect(popup.close).toHaveBeenCalled();
  });
});
