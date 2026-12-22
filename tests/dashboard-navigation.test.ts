import { describe, expect, it } from "vitest";

import {
  canAccessDashboardPath,
  dashboardNavForRole,
  dashboardRoleFromPath,
  DASHBOARD_ROLES,
  isDashboardNavItemActive,
} from "@/features/dashboard/navigation";
import { USER_ROLES } from "@/lib/api/auth";

describe("dashboard role routing", () => {
  it("extracts the dashboard role segment", () => {
    expect(dashboardRoleFromPath("/dashboard/patient")).toBe("patient");
    expect(dashboardRoleFromPath("/dashboard/operator/queue")).toBe(
      "operator",
    );
    expect(dashboardRoleFromPath("/dashboard/admin/operators/123")).toBe(
      "admin",
    );
    expect(dashboardRoleFromPath("/dashboard")).toBeNull();
    expect(dashboardRoleFromPath("/dashboard/unknown")).toBeNull();
    expect(dashboardRoleFromPath("/doctors")).toBeNull();
  });

  it("enforces strict role isolation for dashboard paths", () => {
    for (const role of USER_ROLES) {
      for (const section of DASHBOARD_ROLES) {
        expect(
          canAccessDashboardPath(role, `/dashboard/${section}/module`),
        ).toBe(role === section);
      }
      // Non-dashboard routes are outside this guard.
      expect(canAccessDashboardPath(role, "/doctors")).toBe(true);
    }
  });

  it("never exposes another role's navigation items", () => {
    for (const role of USER_ROLES) {
      const items = dashboardNavForRole(role);
      expect(items.length).toBeGreaterThan(0);
      expect(items[0]?.href).toBe(`/dashboard/${role}`);
      for (const item of items) {
        expect(item.href.startsWith(`/dashboard/${role}`)).toBe(true);
      }
    }
  });

  it("matches overview exactly and module subroutes by prefix", () => {
    expect(
      isDashboardNavItemActive("/dashboard/patient", "/dashboard/patient"),
    ).toBe(true);
    expect(
      isDashboardNavItemActive(
        "/dashboard/patient/appointments",
        "/dashboard/patient",
      ),
    ).toBe(false);
    expect(
      isDashboardNavItemActive(
        "/dashboard/patient/appointments/123",
        "/dashboard/patient/appointments",
      ),
    ).toBe(true);
    expect(
      isDashboardNavItemActive(
        "/dashboard/operator/queue",
        "/dashboard/operator/schedule",
      ),
    ).toBe(false);
  });
});
