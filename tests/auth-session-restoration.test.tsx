import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  pathname: "/dashboard/patient",
  search: "",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: navigation.replace }),
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

import { RequireAuth } from "@/components/auth/require-auth";
import {
  AuthProvider,
  useAuth,
} from "@/components/providers/auth-provider";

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

function authSuccessResponse(
  accessToken = "restored-access-token",
  user: typeof PUBLIC_USER = PUBLIC_USER,
): Response {
  return jsonResponse({
    success: true,
    data: {
      user,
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
        code: "AUTH_REFRESH_REUSED",
        message: "Refresh session is no longer valid.",
      },
    },
    401,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function stubFetchHandler(
  handler: (
    url: string,
    init?: RequestInit,
  ) => Promise<Response> | Response,
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function LogoutButton() {
  const auth = useAuth();
  return (
    <button type="button" onClick={() => void auth.logout()}>
      Logout
    </button>
  );
}

function ProtectedPage() {
  return (
    <div>
      <p>Private dashboard content</p>
      <LogoutButton />
    </div>
  );
}

function renderProtected(options?: { allowedRoles?: readonly ("patient" | "operator" | "admin")[] }) {
  return render(
    <StrictMode>
      <AuthProvider>
        <RequireAuth allowedRoles={options?.allowedRoles}>
          <ProtectedPage />
        </RequireAuth>
      </AuthProvider>
    </StrictMode>,
  );
}

beforeEach(() => {
  navigation.replace.mockReset();
  navigation.pathname = "/dashboard/patient";
  navigation.search = "";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Protected route session restoration", () => {
  it("shows the restoring state without redirecting while initialization is pending", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const refreshGate = deferred<Response>();
    let refreshCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return refreshGate.promise;
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    renderProtected();

    expect(screen.getByText("Restoring your session…")).toBeInTheDocument();
    expect(
      screen.queryByText("Private dashboard content"),
    ).not.toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(refreshCalls).toBe(1);

    refreshGate.resolve(authSuccessResponse());

    await waitFor(() =>
      expect(
        screen.getByText("Private dashboard content"),
      ).toBeInTheDocument(),
    );
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(refreshCalls).toBe(1);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("redirects once after the refresh session is rejected, not during loading", async () => {
    document.cookie = "caresync_csrf=revoked-csrf; path=/";
    let refreshCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return unauthorizedResponse();
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    renderProtected();

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        "/login?next=%2Fdashboard%2Fpatient",
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(navigation.replace).toHaveBeenCalledTimes(1);
    expect(refreshCalls).toBe(1);
    expect(
      screen.queryByText("Private dashboard content"),
    ).not.toBeInTheDocument();
  });

  it("redirects once with the query string when the session cannot be restored", async () => {
    navigation.pathname = "/appointments";
    navigation.search = "operatorId=680000000000000000000401&mode=video";
    const fetchMock = stubFetchHandler((url) => {
      throw new Error(`Unexpected fetch: ${url}`);
    });

    renderProtected({ allowedRoles: ["patient"] });

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        `/login?next=${encodeURIComponent(
          "/appointments?operatorId=680000000000000000000401&mode=video",
        )}`,
      ),
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it("redirects to login after logout without issuing another refresh", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const fetchMock = stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        return authSuccessResponse();
      }
      if (url.endsWith("/auth/logout")) {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const user = userEvent.setup();
    renderProtected();

    await waitFor(() =>
      expect(
        screen.getByText("Private dashboard content"),
      ).toBeInTheDocument(),
    );
    navigation.replace.mockClear();

    await user.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        "/login?next=%2Fdashboard%2Fpatient",
      ),
    );
    expect(
      screen.queryByText("Private dashboard content"),
    ).not.toBeInTheDocument();
    const refreshCalls = fetchMock.mock.calls.filter(([input]) =>
      String(input).endsWith("/auth/refresh"),
    );
    expect(refreshCalls).toHaveLength(1);
  });

  it("keeps role-based redirects after restoration", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    navigation.pathname = "/dashboard/patient";
    const operatorUser = {
      ...PUBLIC_USER,
      id: "680000000000000000000002",
      email: "operator@example.test",
      role: "operator",
    };
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        return authSuccessResponse("operator-access-token", operatorUser);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    renderProtected({ allowedRoles: ["patient"] });

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith("/dashboard/operator"),
    );
    expect(
      screen.queryByText("Private dashboard content"),
    ).not.toBeInTheDocument();
  });
});
