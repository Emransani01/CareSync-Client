import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/doctors",
}));

vi.mock("@/components/layout/auth-actions", () => ({
  AuthActions: () => null,
}));

import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Navbar } from "@/components/layout/navbar";
import { siteConfig } from "@/config/site";

describe("public footer", () => {
  it("renders configured links, support entry point, and health disclaimer", () => {
    render(<Footer />);

    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer).getAllByText(siteConfig.tagline).length,
    ).toBeGreaterThan(0);
    expect(within(footer).getByText(siteConfig.description)).toBeInTheDocument();

    const socialLinks = within(footer).getByRole("navigation", {
      name: "Social media",
    });
    const confirmedProfiles = [
      {
        label: "Facebook",
        href: "https://www.facebook.com/Emransani40/",
      },
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/in/emran-hossain-e1/",
      },
      {
        label: "GitHub",
        href: "https://github.com/Emransani01",
      },
    ];
    for (const profile of confirmedProfiles) {
      const link = within(socialLinks).getByRole("link", {
        name: `CareSync on ${profile.label}`,
      });
      expect(link).toHaveAttribute("href", profile.href);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link).toHaveClass("focus-visible:ring-4");
    }

    const quickLinks = within(footer).getByRole("navigation", {
      name: "Quick links",
    });
    for (const item of siteConfig.footerQuickLinks) {
      expect(
        within(quickLinks).getByRole("link", { name: item.label }),
      ).toHaveAttribute("href", item.href);
    }

    const platformLinks = within(footer).getByRole("navigation", {
      name: "Platform",
    });
    for (const item of siteConfig.footerPlatformLinks) {
      expect(
        within(platformLinks).getByRole("link", { name: item.label }),
      ).toHaveAttribute("href", item.href);
    }

    expect(
      within(footer).getByRole("link", { name: "Contact support" }),
    ).toHaveAttribute("href", "/contact");
    expect(
      within(footer).getByText(/Health disclaimer:/),
    ).toBeInTheDocument();
    expect(
      within(footer).getByText(siteConfig.healthDisclaimer),
    ).toBeInTheDocument();
    expect(
      within(footer).getByText(/All rights reserved\./),
    ).toHaveTextContent(`${siteConfig.copyrightYear} ${siteConfig.name}`);
    expect(
      within(footer).queryByRole("link", { name: /^tel:/ }),
    ).not.toBeInTheDocument();
  });
});

describe("responsive mobile navigation", () => {
  it("opens and closes from the navbar toggle and returns focus on Escape", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    const toggle = screen.getByRole("button", {
      name: "Open navigation menu",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("navigation", { name: "Mobile" }),
    ).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAccessibleName("Close navigation menu");
    const mobileNav = screen.getByRole("navigation", { name: "Mobile" });
    for (const item of siteConfig.nav) {
      expect(
        within(mobileNav).getByRole("link", { name: item.label }),
      ).toHaveAttribute("href", item.href);
    }

    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(toggle).toHaveAttribute("aria-expanded", "false"),
    );
    expect(toggle).toHaveFocus();
  });

  it("closes the mobile panel on an outside pointer press but not on inside presses", () => {
    const onClose = vi.fn();
    render(
      <div>
        <button type="button" aria-controls="mobile-navigation">
          Toggle
        </button>
        <MobileNav onClose={onClose} />
      </div>,
    );

    fireEvent.pointerDown(
      screen.getByRole("navigation", { name: "Mobile" }),
    );
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes and focuses the toggle button when Escape is pressed", () => {
    const onClose = vi.fn();
    render(
      <div>
        <button type="button" aria-controls="mobile-navigation">
          Toggle
        </button>
        <MobileNav onClose={onClose} />
      </div>,
    );

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Toggle" })).toHaveFocus();
  });
});
