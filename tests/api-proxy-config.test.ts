import { describe, expect, it } from "vitest";

import {
  createApiProxyRewrites,
  normalizeApiProxyTarget,
  validateVercelApiConfiguration,
} from "@/lib/api-proxy-config";

describe("API proxy rewrite configuration", () => {
  it("registers no rewrite when the server-side target is absent", () => {
    expect(normalizeApiProxyTarget(undefined)).toBeUndefined();
    expect(normalizeApiProxyTarget("   ")).toBeUndefined();
    expect(createApiProxyRewrites("")).toEqual([]);
  });

  it("rewrites the same-origin /api path to the configured Render origin", () => {
    expect(
      createApiProxyRewrites("https://caresync-api.onrender.com/"),
    ).toEqual([
      {
        source: "/api/:path*",
        destination: "https://caresync-api.onrender.com/api/:path*",
      },
    ]);
  });

  it("supports a local http proxy target", () => {
    expect(normalizeApiProxyTarget("http://localhost:5000")).toBe(
      "http://localhost:5000",
    );
  });

  it.each([
    "ftp://caresync-api.onrender.com",
    "https://user:secret@caresync-api.onrender.com",
    "https://caresync-api.onrender.com/api",
    "https://caresync-api.onrender.com?debug=1",
    "https://caresync-api.onrender.com/#fragment",
    "not-a-url",
  ])("rejects an unsafe or malformed target: %s", (target) => {
    expect(() => normalizeApiProxyTarget(target)).toThrow(
      /API_PROXY_TARGET/,
    );
  });

  it("fails closed for missing or malformed Vercel deployment configuration", () => {
    expect(() =>
      validateVercelApiConfiguration(true, undefined, undefined),
    ).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
    expect(() =>
      validateVercelApiConfiguration(true, "/api/v1", undefined),
    ).toThrow(/API_PROXY_TARGET/);
    expect(() =>
      validateVercelApiConfiguration(
        true,
        "/api/v1",
        "http://caresync-api.onrender.com",
      ),
    ).toThrow(/HTTPS/);
    expect(() =>
      validateVercelApiConfiguration(
        true,
        "/api/v1",
        "https://caresync-api.onrender.com/api",
      ),
    ).toThrow(/API_PROXY_TARGET/);
    expect(() =>
      validateVercelApiConfiguration(
        true,
        "/api/v1",
        "https://caresync-api.onrender.com",
      ),
    ).not.toThrow();
  });
});
