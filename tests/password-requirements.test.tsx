import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PasswordRequirements } from "@/components/auth/password-requirements";

describe("PasswordRequirements", () => {
  it("keeps every policy rule visible", () => {
    render(<PasswordRequirements id="password-rules" password="" />);

    for (const label of [
      /characters/,
      "One lowercase letter",
      "One uppercase letter",
      "One symbol",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole("list")).toHaveAttribute("id", "password-rules");
  });

  it("announces only a concise atomic summary, not the whole list", () => {
    const { rerender } = render(
      <PasswordRequirements password="abc" />,
    );

    const summary = screen.getByText("1 of 4 password requirements met.");
    expect(summary).toHaveAttribute("aria-live", "polite");
    expect(summary).toHaveAttribute("aria-atomic", "true");
    expect(screen.getByRole("list")).not.toHaveAttribute("aria-live");

    rerender(<PasswordRequirements password="Synthetic-Password1!" />);
    expect(
      screen.getByText("4 of 4 password requirements met."),
    ).toBeInTheDocument();
  });
});
