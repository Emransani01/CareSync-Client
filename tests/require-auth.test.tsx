import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  pathname: "/profile",
  search: "",
  auth: {
    status: "unauthenticated" as string,
    user: null as null | { role: string },
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("@/components/providers/auth-provider", () => ({
  useAuth: () => mocks.auth,
}));

import { RequireAuth } from "@/components/auth/require-auth";

beforeEach(() => {
  mocks.replace.mockReset();
  mocks.pathname = "/profile";
  mocks.search = "";
  mocks.auth.status = "unauthenticated";
  mocks.auth.user = null;
});

describe("RequireAuth", () => {
  it("redirects unauthenticated visitors to login with a next path", async () => {
    render(
      <RequireAuth>
        <p>Private content</p>
      </RequireAuth>,
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(
        "/login?next=%2Fprofile",
      ),
    );
    expect(screen.queryByText("Private content")).not.toBeInTheDocument();
    expect(screen.getByText("Redirecting to sign in…")).toBeInTheDocument();
  });

  it("preserves the full pathname and query string through login", async () => {
    const operatorId = "680000000000000000000401";
    mocks.pathname = "/appointments";
    mocks.search = `operatorId=${operatorId}&mode=video`;
    render(
      <RequireAuth allowedRoles={["patient"]}>
        <p>Private content</p>
      </RequireAuth>,
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(
        `/login?next=${encodeURIComponent(
          `/appointments?operatorId=${operatorId}&mode=video`,
        )}`,
      ),
    );
    expect(screen.queryByText("Private content")).not.toBeInTheDocument();
  });

  it("redirects a signed-in user to their own dashboard when the role is not allowed", async () => {
    mocks.auth.status = "authenticated";
    mocks.auth.user = { role: "patient" };
    render(
      <RequireAuth allowedRoles={["admin"]}>
        <p>Admin content</p>
      </RequireAuth>,
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/patient"),
    );
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  it("keeps non-patient roles out of the patient-only booking entry", async () => {
    mocks.auth.status = "authenticated";
    mocks.auth.user = { role: "operator" };
    mocks.pathname = "/appointments";
    mocks.search = "operatorId=680000000000000000000401";
    render(
      <RequireAuth allowedRoles={["patient"]}>
        <p>Booking entry</p>
      </RequireAuth>,
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/operator"),
    );
    expect(screen.queryByText("Booking entry")).not.toBeInTheDocument();
  });

  it("renders content for an authenticated user with no role restriction", () => {
    mocks.auth.status = "authenticated";
    mocks.auth.user = { role: "patient" };
    render(
      <RequireAuth>
        <p>Private content</p>
      </RequireAuth>,
    );
    expect(screen.getByText("Private content")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("renders content when the authenticated role is allowed", () => {
    mocks.auth.status = "authenticated";
    mocks.auth.user = { role: "admin" };
    render(
      <RequireAuth allowedRoles={["admin", "patient"]}>
        <p>Allowed content</p>
      </RequireAuth>,
    );
    expect(screen.getByText("Allowed content")).toBeInTheDocument();
  });

  it("shows a loading state while the session is being restored", () => {
    mocks.auth.status = "loading";
    render(
      <RequireAuth>
        <p>Private content</p>
      </RequireAuth>,
    );
    expect(screen.getByText("Restoring your session…")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
