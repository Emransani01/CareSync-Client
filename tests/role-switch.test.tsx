import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RoleSwitch } from "@/components/auth/role-switch";

describe("RoleSwitch", () => {
  it("keeps the existing routes, next parameter and current-role semantics", () => {
    render(<RoleSwitch active="patient" nextPath="/appointments?operatorId=1" />);

    const patient = screen.getByRole("link", { name: "Patient" });
    const operator = screen.getByRole("link", { name: "Doctor / Operator" });
    expect(patient).toHaveAttribute(
      "href",
      "/register/patient?next=%2Fappointments%3FoperatorId%3D1",
    );
    expect(operator).toHaveAttribute(
      "href",
      "/register/operator?next=%2Fappointments%3FoperatorId%3D1",
    );
    expect(patient).toHaveAttribute("aria-current", "page");
    expect(operator).not.toHaveAttribute("aria-current");
    expect(screen.getByText("I am registering as")).toBeInTheDocument();
  });

  it("marks the operator route current when active", () => {
    render(<RoleSwitch active="operator" />);
    expect(
      screen.getByRole("link", { name: "Doctor / Operator" }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Patient" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
