import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormField } from "@/components/auth/form-field";
import { Input } from "@/components/ui/input";

describe("FormField", () => {
  it("marks a direct control required for assistive technology", () => {
    render(
      <FormField id="field-name" label="Full name" required>
        <Input id="field-name" />
      </FormField>,
    );

    expect(screen.getByLabelText(/full name/i)).toHaveAttribute(
      "aria-required",
      "true",
    );
    expect(screen.getByText("(required)")).toBeInTheDocument();
  });

  it("does not inject aria-required into a wrapper element", () => {
    render(
      <FormField id="wrapped-password" label="Password" required>
        <div className="space-y-2">
          <Input id="wrapped-password" />
        </div>
      </FormField>,
    );

    const control = screen.getByLabelText(/password/i);
    expect(control).not.toHaveAttribute("aria-required");
    expect(control.parentElement).not.toHaveAttribute("aria-required");
    // The requirement is still announced through the label text.
    expect(screen.getByText("(required)")).toBeInTheDocument();
  });

  it("keeps one error element and hides the hint while an error exists", () => {
    render(
      <FormField
        id="field-email"
        label="Email address"
        error="Email is invalid."
        hint="Hidden hint"
      >
        <Input id="field-email" aria-describedby="field-email-error" />
      </FormField>,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Email is invalid.");
    expect(alert).toHaveAttribute("id", "field-email-error");
    expect(screen.queryByText("Hidden hint")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute(
      "aria-describedby",
      "field-email-error",
    );
  });
});
