import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchCurrentUser,
  googleAuthorizationUrl,
  login,
  logoutSession,
  refreshSession,
  registerOperator,
  registerPatient,
} from "@/lib/api/auth";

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

function authSuccessResponse(): Response {
  return jsonResponse({
    success: true,
    data: {
      user: PUBLIC_USER,
      accessToken: "synthetic-access-token",
      tokenType: "Bearer",
      expiresIn: 900,
    },
  });
}

function firstCall(
  fetchMock: { mock: { calls: unknown[][] } },
): [RequestInfo | URL, RequestInit?] {
  return (fetchMock.mock.calls[0] ?? []) as [
    RequestInfo | URL,
    RequestInit?,
  ];
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("auth API client", () => {
  it("logs in with credentials included", async () => {
    const fetchMock = vi.fn(async () => authSuccessResponse());
    vi.stubGlobal("fetch", fetchMock);

    const result = await login({
      email: "patient@example.test",
      password: "Synthetic-Password1!",
    });

    expect(result.data.user.email).toBe("patient@example.test");
    expect(result.data.accessToken).toBe("synthetic-access-token");
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe("http://localhost:5000/api/v1/auth/login");
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
    expect(JSON.parse(String(init?.body))).toEqual({
      email: "patient@example.test",
      password: "Synthetic-Password1!",
    });
  });

  it("registers patients with the verified allowlisted body", async () => {
    const fetchMock = vi.fn(async () => authSuccessResponse());
    vi.stubGlobal("fetch", fetchMock);

    await registerPatient({
      name: "Synthetic Patient",
      email: "patient@example.test",
      password: "Synthetic-Password1!",
      avatarUrl: "https://images.example.test/avatar.png",
    });

    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe(
      "http://localhost:5000/api/v1/auth/register/patient",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      name: "Synthetic Patient",
      email: "patient@example.test",
      password: "Synthetic-Password1!",
      avatarUrl: "https://images.example.test/avatar.png",
    });
  });

  it("registers operators with the required professional fields and default clinics", async () => {
    const fetchMock = vi.fn(async () => authSuccessResponse());
    vi.stubGlobal("fetch", fetchMock);

    await registerOperator({
      name: "Synthetic Operator",
      email: "operator@example.test",
      password: "Synthetic-Password1!",
      licenseNumber: "BMDC-12345",
      departmentId: "670000000000000000000001",
    });

    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe(
      "http://localhost:5000/api/v1/auth/register/operator",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      name: "Synthetic Operator",
      email: "operator@example.test",
      password: "Synthetic-Password1!",
      licenseNumber: "BMDC-12345",
      departmentId: "670000000000000000000001",
      clinicIds: [],
    });
  });

  it("refreshes with the CSRF header and credentials", async () => {
    document.cookie = "caresync_csrf=refresh-csrf-token; path=/";
    const fetchMock = vi.fn(async () => authSuccessResponse());
    vi.stubGlobal("fetch", fetchMock);

    await refreshSession();

    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe("http://localhost:5000/api/v1/auth/refresh");
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
    expect(
      (init?.headers as Record<string, string>)["x-csrf-token"],
    ).toBe("refresh-csrf-token");
  });

  it("logs out with the CSRF header and accepts 204", async () => {
    document.cookie = "caresync_csrf=logout-csrf-token; path=/";
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(logoutSession()).resolves.toBeUndefined();

    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe("http://localhost:5000/api/v1/auth/logout");
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
    expect(
      (init?.headers as Record<string, string>)["x-csrf-token"],
    ).toBe("logout-csrf-token");
  });

  it("fetches the current user with the Bearer token", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ success: true, data: { user: PUBLIC_USER } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const user = await fetchCurrentUser("synthetic-access-token");
    expect(user.email).toBe("patient@example.test");
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe("http://localhost:5000/api/v1/auth/me");
    expect(
      (init?.headers as Record<string, string>).authorization,
    ).toBe("Bearer synthetic-access-token");
  });

  it("builds the server Google OAuth start URL", () => {
    expect(googleAuthorizationUrl()).toBe(
      "http://localhost:5000/api/v1/auth/google/start",
    );
  });
});
