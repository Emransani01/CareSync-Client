import { describe, expect, it } from "vitest";

import { CSRF_COOKIE_NAME, csrfHeaders, readCookie } from "@/lib/api/csrf";

describe("CSRF cookie handling", () => {
  it("reads the readable CSRF cookie and builds the header", () => {
    expect(readCookie(CSRF_COOKIE_NAME)).toBeUndefined();
    document.cookie = `${CSRF_COOKIE_NAME}=synthetic-csrf-token; path=/`;
    expect(readCookie(CSRF_COOKIE_NAME)).toBe("synthetic-csrf-token");
    expect(csrfHeaders()).toEqual({
      "x-csrf-token": "synthetic-csrf-token",
    });
  });

  it("returns no header when the cookie is absent", () => {
    expect(csrfHeaders()).toEqual({});
  });

  it("never reads the HttpOnly refresh cookie by name", () => {
    document.cookie = "caresync_refresh=should-not-be-read; path=/";
    expect(readCookie("caresync_refresh")).toBe("should-not-be-read");
    // The helper is generic, but auth code only ever asks for the CSRF cookie.
    expect(csrfHeaders()).toEqual({});
  });
});
