import { describe, expect, it } from "vitest";

import { siteConfig } from "@/config/site";

describe("public navigation configuration", () => {
  const links = [
    ...siteConfig.nav,
    ...siteConfig.footerQuickLinks,
    ...siteConfig.footerPlatformLinks,
  ];

  it("only points at implemented routes or real homepage anchors", () => {
    const validHref = /^\/(?:[a-z-]+(?:\/[a-z-]+)*)?(?:#[\w-]+)?$/;
    for (const link of links) {
      expect(link.href.startsWith("/")).toBe(true);
      expect(link.href).toMatch(validHref);
    }
  });

  it("links AI navigation to the implemented assistant page", () => {
    expect(siteConfig.aiRoute).toBe("/ai-assistant");
    expect(links.some((link) => link.href === "/ai-assistant")).toBe(true);
  });

  it("includes the required public pages", () => {
    const hrefs = new Set(links.map((link) => link.href));
    for (const required of [
      "/",
      "/doctors",
      "/about",
      "/contact",
      "/ai-assistant",
      "/#departments",
      "/#how-it-works",
    ]) {
      expect(hrefs.has(required)).toBe(true);
    }
  });

  it("keeps unverified support contact details as explicit placeholders", () => {
    expect(siteConfig.supportContact).toEqual({
      status: "pending_verification",
      phone: null,
      email: null,
    });
  });
});
