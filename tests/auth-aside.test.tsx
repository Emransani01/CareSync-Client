import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ pathname: "/login" }));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

import { AuthAside } from "@/components/auth/auth-aside";
import { siteConfig } from "@/config/site";

beforeEach(() => {
  mocks.pathname = "/login";
});

describe("AuthAside", () => {
  it("uses the Sign In trust panel on the login route", () => {
    render(<AuthAside />);

    expect(
      screen.getByRole("heading", {
        name: /your care, exactly where you left it/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Verified specialists")).toBeInTheDocument();
    expect(screen.getByText("Private by design")).toBeInTheDocument();
  });

  it("renders the full registration brand showcase with exact preserved content", () => {
    mocks.pathname = "/register/patient";
    render(<AuthAside />);

    expect(
      screen.getByRole("heading", { name: /care that stays in sync/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: /your care, exactly where you left it/i,
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /caresync/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Find the right specialist, keep your records together, and manage every consultation from one secure account.",
      ),
    ).toBeInTheDocument();
    for (const feature of [
      "Verified specialists and transparent schedules.",
      "Private clinical records, prescriptions, and notes.",
      "One account for patients, doctors, and clinic teams.",
    ]) {
      expect(screen.getByText(feature)).toBeInTheDocument();
    }
    expect(screen.getByText(siteConfig.healthDisclaimer)).toBeInTheDocument();
  });
});
