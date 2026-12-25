import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  apiRequest,
  apiRequestNoContent,
  ApiError,
  getApiBaseUrl,
} from "@/lib/api/client";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("API base URL", () => {
  it("uses the configured URL and strips trailing slashes", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_API_BASE_URL",
      "https://api.example.test/api/v1///",
    );
    expect(getApiBaseUrl()).toBe("https://api.example.test/api/v1");
  });

  it("falls back to the local server when unset or empty", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    expect(getApiBaseUrl()).toBe("http://localhost:5000/api/v1");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "   ");
    expect(getApiBaseUrl()).toBe("http://localhost:5000/api/v1");
  });

  it("supports the same-origin proxy base path", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1/");
    expect(getApiBaseUrl()).toBe("/api/v1");
  });
});

describe("apiRequest", () => {
  it("builds the URL, sends JSON with credentials/headers, and validates the response", async () => {
    const fetchMock = vi.fn(
      async () => jsonResponse({ success: true, data: { id: "operator-1" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const schema = z.object({
      success: z.literal(true),
      data: z.object({ id: z.string() }),
    });

    const result = await apiRequest("/operators", {
      method: "POST",
      body: { name: "Synthetic" },
      query: { page: 2, flag: true, empty: undefined, blank: "" },
      headers: { authorization: "Bearer token" },
      credentials: "include",
      schema,
    });

    expect(result).toEqual({ success: true, data: { id: "operator-1" } });
    const call = (fetchMock.mock.calls[0] ?? []) as unknown as [
      RequestInfo | URL,
      RequestInit?,
    ];
    expect(call?.[0]).toBe(
      "http://localhost:5000/api/v1/operators?page=2&flag=true",
    );
    const init = call?.[1];
    expect(init).toMatchObject({
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "content-type": "application/json",
        authorization: "Bearer token",
      },
    });
    expect(JSON.parse(String(init?.body))).toEqual({ name: "Synthetic" });
  });

  it("resolves a same-origin relative API base against the page origin", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
    const fetchMock = vi.fn(
      async () => jsonResponse({ success: true, data: { id: "operator-1" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/operators", {
      query: { page: 2 },
      credentials: "include",
      schema: z.object({
        success: z.literal(true),
        data: z.object({ id: z.string() }),
      }),
    });

    const call = (fetchMock.mock.calls[0] ?? []) as unknown as [
      RequestInfo | URL,
      RequestInit?,
    ];
    expect(call?.[0]).toBe(
      `${window.location.origin}/api/v1/operators?page=2`,
    );
    expect(call?.[1]).toMatchObject({ credentials: "include" });
  });

  it("maps the server error envelope to ApiError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          {
            success: false,
            error: {
              code: "AUTH_FORBIDDEN",
              message: "You do not have permission.",
              details: [{ path: "role", message: "Denied" }],
            },
          },
          403,
        ),
      ),
    );

    const error = await apiRequest("/auth/me", {
      schema: z.object({}),
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError).toMatchObject({
      status: 403,
      code: "AUTH_FORBIDDEN",
      message: "You do not have permission.",
      details: [{ path: "role", message: "Denied" }],
    });
    expect(apiError.isForbidden).toBe(true);
    expect(apiError.isUnauthorized).toBe(false);
    expect(apiError.isNetworkError).toBe(false);
  });

  it("flags 401 responses for re-authentication", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          {
            success: false,
            error: { code: "AUTH_REQUIRED", message: "Authentication is required." },
          },
          401,
        ),
      ),
    );
    const error = (await apiRequest("/auth/me", {
      schema: z.object({}),
    }).catch((caught: unknown) => caught)) as ApiError;
    expect(error.isUnauthorized).toBe(true);
    expect(error.isForbidden).toBe(false);
  });

  it("falls back to a generic error for non-JSON error responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("gateway down", { status: 502 })),
    );
    const error = (await apiRequest("/health", {
      schema: z.object({}),
    }).catch((caught: unknown) => caught)) as ApiError;
    expect(error).toMatchObject({
      status: 502,
      code: "UNKNOWN_ERROR",
      message: "The CareSync API responded with status 502.",
    });
  });

  it("rejects unexpected success shapes without exposing them", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ success: true, data: {} })),
    );
    const error = (await apiRequest("/operators/1", {
      schema: z.object({ success: z.literal(true), data: z.object({ id: z.string() }) }),
    }).catch((caught: unknown) => caught)) as ApiError;
    expect(error).toMatchObject({
      status: 200,
      code: "INVALID_RESPONSE",
      message: "The CareSync API returned an unexpected response shape.",
    });
  });

  it("maps network failures and preserves abort errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    const networkError = (await apiRequest("/health", {
      schema: z.object({}),
    }).catch((caught: unknown) => caught)) as ApiError;
    expect(networkError).toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
    });
    expect(networkError.isNetworkError).toBe(true);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("Aborted", "AbortError");
      }),
    );
    const abortError = await apiRequest("/health", {
      schema: z.object({}),
    }).catch((caught: unknown) => caught);
    expect(abortError).toBeInstanceOf(DOMException);
    expect((abortError as DOMException).name).toBe("AbortError");
  });

  it("supports empty success responses", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiRequestNoContent("/auth/logout", { method: "POST" }),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
