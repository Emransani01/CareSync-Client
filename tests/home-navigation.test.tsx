import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  pathname: "/",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock("@/components/layout/auth-actions", () => ({
  AuthActions: () => null,
}));

import { Navbar } from "@/components/layout/navbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { HomeScrollReset } from "@/features/home/components/home-scroll-reset";

const scrollTo = vi.fn();

function mockNavigationType(type: string) {
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([
    { type },
  ] as unknown as PerformanceEntryList);
}

beforeEach(() => {
  mocks.pathname = "/";
  scrollTo.mockReset();
  vi.stubGlobal("scrollTo", scrollTo);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("navbar home navigation", () => {
  it("returns to the top when the brand link is clicked on the homepage", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    const brand = screen.getByRole("link", { name: /caresync/i });
    expect(brand).toHaveAttribute("href", "/");
    await user.click(brand);

    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0, left: 0 }),
    );
  });

  it("returns to the top when the Home nav link is clicked on the homepage", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    await user.click(screen.getByRole("link", { name: "Home" }));

    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0, left: 0 }),
    );
  });

  it("does not handle scrolling on another route (normal navigation resets it)", async () => {
    mocks.pathname = "/doctors";
    const user = userEvent.setup();
    render(<Navbar />);

    await user.click(screen.getByRole("link", { name: /caresync/i }));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("keeps the whole brand area as one accessible link with no nested anchors", () => {
    render(<Navbar />);

    const brandLinks = screen.getAllByRole("link", { name: /caresync/i });
    expect(brandLinks).toHaveLength(1);
    const brand = brandLinks[0];
    expect(brand).toHaveAttribute("href", "/");
    expect(brand.textContent).toContain("CareSync");
    expect(brand.querySelector("a")).toBeNull();
    expect(within(brand).queryByRole("link")).toBeNull();
  });

  it("returns to the top from the mobile Home link and closes the menu", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<MobileNav onClose={onClose} />);

    await user.click(screen.getByRole("link", { name: "Home" }));

    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0, left: 0 }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("homepage reload scroll reset", () => {
  it("resets to the top after a reload", () => {
    mockNavigationType("reload");
    render(<HomeScrollReset />);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("does nothing on a normal navigation", () => {
    mockNavigationType("navigate");
    render(<HomeScrollReset />);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("does not interfere with Back/Forward navigation", () => {
    mockNavigationType("back_forward");
    render(<HomeScrollReset />);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("resets hash URLs to the top on reload without rewriting the URL", () => {
    mockNavigationType("reload");
    window.history.replaceState(null, "", "/#departments");
    render(<HomeScrollReset />);

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(window.location.hash).toBe("#departments");
    window.history.replaceState(null, "", "/");
  });
});
