import { describe, expect, it } from "vitest";

import {
  dashboardPathForRole,
  isUserRole,
  loginPathFor,
  roleLabel,
  safeNextPath,
  withNextPath,
} from "@/lib/auth/roles";

describe("role and redirect helpers", () => {
  it("maps each role to its dashboard and label", () => {
    expect(dashboardPathForRole("admin")).toBe("/dashboard/admin");
    expect(dashboardPathForRole("operator")).toBe("/dashboard/operator");
    expect(dashboardPathForRole("patient")).toBe("/dashboard/patient");
    expect(roleLabel("operator")).toBe("Doctor / Operator");
    expect(isUserRole("patient")).toBe(true);
    expect(isUserRole("superadmin")).toBe(false);
  });

  it("only accepts same-origin absolute next paths", () => {
    expect(safeNextPath("/appointments")).toBe("/appointments");
    expect(safeNextPath("/dashboard/patient?tab=1")).toBe(
      "/dashboard/patient?tab=1",
    );
    for (const unsafe of [
      null,
      undefined,
      "",
      "appointments",
      "//evil.example",
      "/\\evil.example",
      "https://evil.example",
      "javascript:alert(1)",
    ]) {
      expect(safeNextPath(unsafe)).toBeNull();
    }
  });

  it("encodes the next path into the login URL", () => {
    expect(loginPathFor("/profile?tab=security")).toBe(
      "/login?next=%2Fprofile%3Ftab%3Dsecurity",
    );
  });

  it("adds only safe next paths to internal auth links", () => {
    const booking = "/appointments?operatorId=680000000000000000000401";
    expect(withNextPath("/register/patient", booking)).toBe(
      `/register/patient?next=${encodeURIComponent(booking)}`,
    );
    for (const unsafe of [
      null,
      undefined,
      "",
      "//evil.example",
      "/\\evil.example",
      "https://evil.example",
    ]) {
      expect(withNextPath("/register/operator", unsafe)).toBe(
        "/register/operator",
      );
    }
  });
});
