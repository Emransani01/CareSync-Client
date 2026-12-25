import { StrictMode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  AuthProvider,
  useAuth,
} from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api/client";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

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
  accessToken = "synthetic-access-token",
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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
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

function stubFetchSequence(responses: Array<Response | Error>) {
  const fetchMock = vi.fn(async () => {
    const next = responses.shift();
    if (!next) {
      throw new Error("Unexpected fetch call");
    }
    if (next instanceof Error) {
      throw next;
    }
    return next;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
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

function Harness() {
  const auth = useAuth();
  const runAuthorizedRequest = useAuthorizedRequest();
  const [authorizedToken, setAuthorizedToken] = useState("none");
  const [authorizedError, setAuthorizedError] = useState("none");

  const handleAuthorizedRequest = () => {
    void runAuthorizedRequest(async (token) => token).then(
      (token) => {
        setAuthorizedToken(token);
        setAuthorizedError("none");
      },
      (error: unknown) => {
        setAuthorizedToken("none");
        setAuthorizedError(
          error instanceof Error ? error.message : "Unknown error",
        );
      },
    );
  };

  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <span data-testid="user">{auth.user?.email ?? "none"}</span>
      <span data-testid="token">{auth.accessToken ?? "none"}</span>
      <span data-testid="ref-token">{auth.getAccessToken() ?? "none"}</span>
      <span data-testid="is-authenticated">
        {String(auth.isAuthenticated)}
      </span>
      <span data-testid="authorized-token">{authorizedToken}</span>
      <span data-testid="authorized-error">{authorizedError}</span>
      <button
        type="button"
        onClick={() =>
          void auth.login({
            email: "patient@example.test",
            password: "Synthetic-Password1!",
          })
        }
      >
        login
      </button>
      <button type="button" onClick={() => void auth.logout()}>
        logout
      </button>
      <button type="button" onClick={() => void auth.refresh()}>
        refresh
      </button>
      <button type="button" onClick={handleAuthorizedRequest}>
        authorized request
      </button>
    </div>
  );
}

function ConcurrentHarness() {
  const auth = useAuth();
  const runAuthorizedRequest = useAuthorizedRequest();
  const [outcomes, setOutcomes] = useState<string[]>([]);
  const [settled, setSettled] = useState(false);
  const [refreshResult, setRefreshResult] = useState("none");

  const runTwo = () => {
    const operation = async (token: string) => {
      if (token === "expired-access-token") {
        throw new ApiError(401, "AUTH_INVALID_TOKEN", "Expired.");
      }
      return token;
    };
    setOutcomes([]);
    setSettled(false);
    void Promise.allSettled([
      runAuthorizedRequest(operation),
      runAuthorizedRequest(operation),
    ]).then((results) => {
      setOutcomes(
        results.map((result) =>
          result.status === "fulfilled"
            ? `ok:${result.value}`
            : `error:${
                result.reason instanceof Error
                  ? result.reason.message
                  : "unknown"
              }`,
        ),
      );
      setSettled(true);
    });
  };

  const handleRefresh = () => {
    setRefreshResult("pending");
    void auth.refresh().then((user) => {
      setRefreshResult(user ? user.email : "none");
    });
  };

  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <span data-testid="user">{auth.user?.email ?? "none"}</span>
      <span data-testid="token">{auth.accessToken ?? "none"}</span>
      <span data-testid="ref-token">{auth.getAccessToken() ?? "none"}</span>
      <span data-testid="is-authenticated">
        {String(auth.isAuthenticated)}
      </span>
      <span data-testid="outcomes">{outcomes.join("|")}</span>
      <span data-testid="settled">{String(settled)}</span>
      <span data-testid="refresh-result">{refreshResult}</span>
      <button type="button" onClick={runTwo}>
        run two
      </button>
      <button type="button" onClick={handleRefresh}>
        refresh
      </button>
      <button type="button" onClick={() => void auth.logout()}>
        logout
      </button>
    </div>
  );
}

function SessionSwitchHarness({
  lateRequestGate,
}: {
  lateRequestGate?: Promise<void>;
}) {
  const auth = useAuth();
  const runAuthorizedRequest = useAuthorizedRequest();
  const [actionResult, setActionResult] = useState("none");
  const [refreshResult, setRefreshResult] = useState("none");
  const [lateOutcome, setLateOutcome] = useState("none");

  const runAction = (action: () => Promise<{ email: string }>) => {
    setActionResult("pending");
    void action().then(
      (user) => setActionResult(user.email),
      (error: unknown) =>
        setActionResult(
          `error:${error instanceof Error ? error.message : "unknown"}`,
        ),
    );
  };

  const handleRefresh = () => {
    setRefreshResult("pending");
    void auth.refresh().then((user) => {
      setRefreshResult(user ? user.email : "none");
    });
  };

  const runLateRequest = () => {
    setLateOutcome("pending");
    void runAuthorizedRequest(async (token) => {
      if (lateRequestGate) {
        await lateRequestGate;
      }
      if (token === "expired-access-token") {
        throw new ApiError(401, "AUTH_INVALID_TOKEN", "Expired.");
      }
      return `ok:${token}`;
    }).then(
      (outcome) => setLateOutcome(outcome),
      (error: unknown) =>
        setLateOutcome(
          `error:${error instanceof Error ? error.message : "unknown"}`,
        ),
    );
  };

  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <span data-testid="user">{auth.user?.email ?? "none"}</span>
      <span data-testid="token">{auth.accessToken ?? "none"}</span>
      <span data-testid="ref-token">{auth.getAccessToken() ?? "none"}</span>
      <span data-testid="is-authenticated">
        {String(auth.isAuthenticated)}
      </span>
      <span data-testid="action-result">{actionResult}</span>
      <span data-testid="refresh-result">{refreshResult}</span>
      <span data-testid="late-outcome">{lateOutcome}</span>
      <button type="button" onClick={handleRefresh}>
        refresh
      </button>
      <button
        type="button"
        onClick={() =>
          runAction(() =>
            auth.login({
              email: "new-login@example.test",
              password: "Synthetic-Password1!",
            }),
          )
        }
      >
        login
      </button>
      <button
        type="button"
        onClick={() =>
          runAction(() =>
            auth.registerPatient({
              name: "Synthetic Registered Patient",
              email: "new-patient@example.test",
              password: "Synthetic-Password1!",
            }),
          )
        }
      >
        register patient
      </button>
      <button
        type="button"
        onClick={() =>
          runAction(() =>
            auth.registerOperator({
              name: "Synthetic Registered Operator",
              email: "new-operator@example.test",
              password: "Synthetic-Password1!",
              licenseNumber: "SYN-LIC-001",
              departmentId: "680000000000000000000002",
              clinicIds: [],
            }),
          )
        }
      >
        register operator
      </button>
      <button type="button" onClick={runLateRequest}>
        late request
      </button>
    </div>
  );
}

function renderProvider() {
  return render(
    <AuthProvider>
      <Harness />
    </AuthProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AuthProvider session lifecycle", () => {
  it("starts signed out without a CSRF cookie and makes no request", async () => {
    const fetchMock = stubFetchSequence([]);
    renderProvider();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
  });

  it("restores the session from the refresh cookie", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const fetchMock = stubFetchSequence([authSuccessResponse()]);
    renderProvider();

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(screen.getByTestId("user")).toHaveTextContent(
      "patient@example.test",
    );
    expect(screen.getByTestId("token")).toHaveTextContent(
      "synthetic-access-token",
    );
    expect(screen.getByTestId("ref-token")).toHaveTextContent(
      "synthetic-access-token",
    );
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("true");

    const [url, init] = (fetchMock.mock.calls[0] ?? []) as unknown as [
      RequestInfo | URL,
      RequestInit?,
    ];
    expect(String(url)).toBe("http://localhost:5000/api/v1/auth/refresh");
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
    expect((init?.headers as Record<string, string>)["x-csrf-token"]).toBe(
      "synthetic-csrf",
    );
  });

  it("uses the restored access token for an authorized request after reload", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const fetchMock = stubFetchSequence([authSuccessResponse()]);
    const user = userEvent.setup();
    renderProvider();

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    await user.click(
      screen.getByRole("button", { name: "authorized request" }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("authorized-token")).toHaveTextContent(
        "synthetic-access-token",
      ),
    );
    expect(screen.getByTestId("authorized-error")).toHaveTextContent("none");
    expect(screen.getByTestId("ref-token")).toHaveTextContent(
      "synthetic-access-token",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("treats a rejected refresh as signed out", async () => {
    document.cookie = "caresync_csrf=stale-csrf; path=/";
    stubFetchSequence([unauthorizedResponse()]);
    renderProvider();

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
    expect(screen.getByTestId("ref-token")).toHaveTextContent("none");
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("false");
  });

  it("logs in, keeps the token in memory, and clears everything on logout", async () => {
    const user = userEvent.setup();
    stubFetchSequence([
      authSuccessResponse(),
      new Response(null, { status: 204 }),
    ]);
    renderProvider();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );

    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(screen.getByTestId("token")).toHaveTextContent(
      "synthetic-access-token",
    );

    // The real Server sets the CSRF cookie alongside the session.
    document.cookie = "caresync_csrf=after-login; path=/";
    await user.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
  });

  it("clears local state even when server logout fails", async () => {
    const user = userEvent.setup();
    stubFetchSequence([
      authSuccessResponse(),
      new TypeError("fetch failed"),
    ]);
    renderProvider();
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );

    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    document.cookie = "caresync_csrf=after-login; path=/";
    await user.click(screen.getByRole("button", { name: "logout" }));

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(screen.getByTestId("token")).toHaveTextContent("none");
  });
});

describe("AuthProvider single-flight refresh", () => {
  it("shares one refresh across concurrent unauthorized requests", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const refreshGate = deferred<Response>();
    let refreshCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return refreshCalls === 1
          ? authSuccessResponse("expired-access-token")
          : refreshGate.promise;
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <ConcurrentHarness />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(screen.getByTestId("ref-token")).toHaveTextContent(
      "expired-access-token",
    );

    await user.click(screen.getByRole("button", { name: "run two" }));
    await waitFor(() => expect(refreshCalls).toBeGreaterThanOrEqual(2));
    expect(screen.getByTestId("settled")).toHaveTextContent("false");

    refreshGate.resolve(authSuccessResponse("fresh-access-token"));
    await waitFor(() =>
      expect(screen.getByTestId("settled")).toHaveTextContent("true"),
    );
    expect(screen.getByTestId("outcomes")).toHaveTextContent(
      "ok:fresh-access-token|ok:fresh-access-token",
    );
    expect(screen.getByTestId("token")).toHaveTextContent(
      "fresh-access-token",
    );
    expect(screen.getByTestId("ref-token")).toHaveTextContent(
      "fresh-access-token",
    );
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("true");
    expect(refreshCalls).toBe(2);
  });

  it("clears the session when the shared refresh fails", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const refreshGate = deferred<Response>();
    let refreshCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return refreshCalls === 1
          ? authSuccessResponse("expired-access-token")
          : refreshGate.promise;
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <ConcurrentHarness />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    await user.click(screen.getByRole("button", { name: "run two" }));
    await waitFor(() => expect(refreshCalls).toBeGreaterThanOrEqual(2));

    refreshGate.resolve(unauthorizedResponse());
    await waitFor(() =>
      expect(screen.getByTestId("settled")).toHaveTextContent("true"),
    );
    expect(screen.getByTestId("outcomes")).toHaveTextContent(
      "error:Expired.|error:Expired.",
    );
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
    expect(screen.getByTestId("ref-token")).toHaveTextContent("none");
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("false");
    expect(refreshCalls).toBe(2);
  });

  it("ignores a refresh that resolves after logout", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const refreshGate = deferred<Response>();
    let refreshCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return refreshCalls === 1
          ? authSuccessResponse("expired-access-token")
          : refreshGate.promise;
      }
      if (url.endsWith("/auth/logout")) {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <ConcurrentHarness />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    await user.click(screen.getByRole("button", { name: "refresh" }));
    await waitFor(() => expect(refreshCalls).toBe(2));
    expect(screen.getByTestId("refresh-result")).toHaveTextContent("pending");

    await user.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );

    refreshGate.resolve(authSuccessResponse("stale-access-token"));
    await waitFor(() =>
      expect(screen.getByTestId("refresh-result")).toHaveTextContent("none"),
    );
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
    expect(screen.getByTestId("ref-token")).toHaveTextContent("none");
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("false");
  });
});

const SESSION_SWITCH_CASES = [
  {
    name: "login",
    button: "login",
    path: "/auth/login",
    token: "login-access-token",
    user: { ...PUBLIC_USER, email: "new-login@example.test" },
  },
  {
    name: "patient registration",
    button: "register patient",
    path: "/auth/register/patient",
    token: "patient-registration-token",
    user: { ...PUBLIC_USER, email: "new-patient@example.test" },
  },
  {
    name: "operator registration",
    button: "register operator",
    path: "/auth/register/operator",
    token: "operator-registration-token",
    user: {
      ...PUBLIC_USER,
      email: "new-operator@example.test",
      role: "operator",
    },
  },
] as const;

describe("AUTH-004 review defect corrections", () => {
  it("does not refresh or restore auth when a 401 arrives during logout", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const logoutGate = deferred<Response>();
    let refreshCalls = 0;
    let logoutCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return authSuccessResponse("expired-access-token");
      }
      if (url.endsWith("/auth/logout")) {
        logoutCalls += 1;
        return logoutGate.promise;
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <ConcurrentHarness />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(refreshCalls).toBe(1);

    await user.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() => expect(logoutCalls).toBe(1));

    await user.click(screen.getByRole("button", { name: "run two" }));
    await waitFor(() =>
      expect(screen.getByTestId("settled")).toHaveTextContent("true"),
    );
    expect(screen.getByTestId("outcomes")).toHaveTextContent(
      "error:Expired.|error:Expired.",
    );
    expect(refreshCalls).toBe(1);

    logoutGate.resolve(new Response(null, { status: 204 }));
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
    expect(screen.getByTestId("ref-token")).toHaveTextContent("none");
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("false");
    expect(refreshCalls).toBe(1);
  });

  describe.each(SESSION_SWITCH_CASES)(
    "newer $name session",
    ({ button, path, token, user }) => {
      it("is not overwritten by a stale refresh success", async () => {
        document.cookie = "caresync_csrf=synthetic-csrf; path=/";
        const refreshGate = deferred<Response>();
        let refreshCalls = 0;
        stubFetchHandler((url) => {
          if (url.endsWith("/auth/refresh")) {
            refreshCalls += 1;
            return refreshCalls === 1
              ? authSuccessResponse("expired-access-token")
              : refreshGate.promise;
          }
          if (url.endsWith(path)) {
            return authSuccessResponse(token, user);
          }
          throw new Error(`Unexpected fetch: ${url}`);
        });
        const actor = userEvent.setup();
        render(
          <AuthProvider>
            <SessionSwitchHarness />
          </AuthProvider>,
        );
        await waitFor(() =>
          expect(screen.getByTestId("status")).toHaveTextContent(
            "authenticated",
          ),
        );
        expect(screen.getByTestId("ref-token")).toHaveTextContent(
          "expired-access-token",
        );

        await actor.click(screen.getByRole("button", { name: "refresh" }));
        await waitFor(() => expect(refreshCalls).toBe(2));
        expect(screen.getByTestId("refresh-result")).toHaveTextContent(
          "pending",
        );

        await actor.click(screen.getByRole("button", { name: button }));
        await waitFor(() =>
          expect(screen.getByTestId("token")).toHaveTextContent(token),
        );
        expect(screen.getByTestId("user")).toHaveTextContent(user.email);
        expect(screen.getByTestId("action-result")).toHaveTextContent(
          user.email,
        );

        refreshGate.resolve(authSuccessResponse("stale-refresh-token"));
        await waitFor(() =>
          expect(screen.getByTestId("refresh-result")).toHaveTextContent(
            "none",
          ),
        );
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
        expect(screen.getByTestId("user")).toHaveTextContent(user.email);
        expect(screen.getByTestId("token")).toHaveTextContent(token);
        expect(screen.getByTestId("ref-token")).toHaveTextContent(token);
        expect(screen.getByTestId("is-authenticated")).toHaveTextContent(
          "true",
        );
      });

      it("is not cleared by a stale refresh failure", async () => {
        document.cookie = "caresync_csrf=synthetic-csrf; path=/";
        const refreshGate = deferred<Response>();
        let refreshCalls = 0;
        stubFetchHandler((url) => {
          if (url.endsWith("/auth/refresh")) {
            refreshCalls += 1;
            return refreshCalls === 1
              ? authSuccessResponse("expired-access-token")
              : refreshGate.promise;
          }
          if (url.endsWith(path)) {
            return authSuccessResponse(token, user);
          }
          throw new Error(`Unexpected fetch: ${url}`);
        });
        const actor = userEvent.setup();
        render(
          <AuthProvider>
            <SessionSwitchHarness />
          </AuthProvider>,
        );
        await waitFor(() =>
          expect(screen.getByTestId("status")).toHaveTextContent(
            "authenticated",
          ),
        );

        await actor.click(screen.getByRole("button", { name: "refresh" }));
        await waitFor(() => expect(refreshCalls).toBe(2));
        expect(screen.getByTestId("refresh-result")).toHaveTextContent(
          "pending",
        );

        await actor.click(screen.getByRole("button", { name: button }));
        await waitFor(() =>
          expect(screen.getByTestId("token")).toHaveTextContent(token),
        );

        refreshGate.resolve(unauthorizedResponse());
        await waitFor(() =>
          expect(screen.getByTestId("refresh-result")).toHaveTextContent(
            "none",
          ),
        );
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
        expect(screen.getByTestId("user")).toHaveTextContent(user.email);
        expect(screen.getByTestId("token")).toHaveTextContent(token);
        expect(screen.getByTestId("ref-token")).toHaveTextContent(token);
        expect(screen.getByTestId("is-authenticated")).toHaveTextContent(
          "true",
        );
      });
    },
  );

  it("does not retry a late 401 under a newer login session token", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    const lateGate = deferred<void>();
    const loginUser = {
      ...PUBLIC_USER,
      email: "new-login@example.test",
    };
    let refreshCalls = 0;
    let loginCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return refreshCalls === 1
          ? authSuccessResponse("expired-access-token")
          : authSuccessResponse("unexpected-refresh-token");
      }
      if (url.endsWith("/auth/login")) {
        loginCalls += 1;
        return authSuccessResponse("login-access-token", loginUser);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    const actor = userEvent.setup();
    render(
      <AuthProvider>
        <SessionSwitchHarness lateRequestGate={lateGate.promise} />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(screen.getByTestId("ref-token")).toHaveTextContent(
      "expired-access-token",
    );

    await actor.click(screen.getByRole("button", { name: "late request" }));
    await waitFor(() =>
      expect(screen.getByTestId("late-outcome")).toHaveTextContent("pending"),
    );
    await actor.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(loginCalls).toBe(1));
    await waitFor(() =>
      expect(screen.getByTestId("token")).toHaveTextContent(
        "login-access-token",
      ),
    );

    lateGate.resolve();
    await waitFor(() =>
      expect(screen.getByTestId("late-outcome")).toHaveTextContent(
        "error:Expired.",
      ),
    );
    expect(refreshCalls).toBe(1);
    expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    expect(screen.getByTestId("user")).toHaveTextContent(loginUser.email);
    expect(screen.getByTestId("token")).toHaveTextContent("login-access-token");
    expect(screen.getByTestId("ref-token")).toHaveTextContent(
      "login-access-token",
    );
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("true");
  });
});

describe("AuthProvider startup restoration under React StrictMode", () => {
  it("restores the session with a single rotating refresh request", async () => {
    document.cookie = "caresync_csrf=synthetic-csrf; path=/";
    let activeRefreshToken = "refresh-token-1";
    let familyRevoked = false;
    let refreshCalls = 0;
    const signals: Array<AbortSignal | undefined> = [];

    stubFetchHandler((url, init) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        signals.push(init?.signal ?? undefined);
        if (familyRevoked || activeRefreshToken !== "refresh-token-1") {
          familyRevoked = true;
          return unauthorizedResponse();
        }
        activeRefreshToken = "refresh-token-2";
        return authSuccessResponse("strict-mode-access-token");
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    render(
      <StrictMode>
        <AuthProvider>
          <Harness />
        </AuthProvider>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );
    expect(refreshCalls).toBe(1);
    expect(signals[0]?.aborted).toBe(false);
    expect(screen.getByTestId("token")).toHaveTextContent(
      "strict-mode-access-token",
    );
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("true");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("lands safely signed out after one rejected refresh without looping", async () => {
    document.cookie = "caresync_csrf=revoked-csrf; path=/";
    let refreshCalls = 0;
    stubFetchHandler((url) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        return unauthorizedResponse();
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    render(
      <StrictMode>
        <AuthProvider>
          <Harness />
        </AuthProvider>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    // Give any accidental retry loop a chance to fire.
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(refreshCalls).toBe(1);
    expect(screen.getByTestId("user")).toHaveTextContent("none");
    expect(screen.getByTestId("token")).toHaveTextContent("none");
    expect(screen.getByTestId("ref-token")).toHaveTextContent("none");
    expect(screen.getByTestId("is-authenticated")).toHaveTextContent("false");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("sends no startup refresh when the CSRF cookie is absent, even in StrictMode", async () => {
    const fetchMock = stubFetchSequence([]);
    render(
      <StrictMode>
        <AuthProvider>
          <Harness />
        </AuthProvider>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
