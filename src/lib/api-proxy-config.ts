/**
 * Server-side Next.js rewrite configuration for the CareSync API proxy.
 *
 * In the Vercel deployment the browser calls `/api/v1/...` on the frontend
 * origin. Next.js forwards those requests to the Render API origin configured
 * by the server-only `API_PROXY_TARGET` variable. Keeping the API same-origin
 * lets the existing HttpOnly refresh cookie and readable CSRF cookie work
 * without weakening SameSite security.
 */

const API_PREFIX = "/api";

export interface ApiProxyRewrite {
  source: string;
  destination: string;
}

/**
 * Vercel builds must not silently ship with a localhost API fallback or an
 * unproxied cross-site API. Local builds may omit these values intentionally.
 */
export function validateVercelApiConfiguration(
  isVercel: boolean,
  publicApiBaseUrl: string | undefined,
  proxyTarget: string | undefined,
): void {
  if (!isVercel) {
    return;
  }
  if (publicApiBaseUrl?.trim() !== "/api/v1") {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL must be /api/v1 for the Vercel same-origin API proxy.",
    );
  }
  const target = normalizeApiProxyTarget(proxyTarget);
  if (!target) {
    throw new Error(
      "API_PROXY_TARGET is required for the Vercel same-origin API proxy.",
    );
  }
  if (!target.startsWith("https://")) {
    throw new Error("API_PROXY_TARGET must use HTTPS on Vercel.");
  }
}

/**
 * Validates and normalizes the server-only API proxy target.
 *
 * Only a bare http(s) origin is accepted: credentials, paths, query strings,
 * and fragments are rejected so the rewrite cannot be pointed at an arbitrary
 * URL shape.
 */
export function normalizeApiProxyTarget(
  value: string | undefined,
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }

  let target: URL;
  try {
    target = new URL(trimmed);
  } catch {
    throw new Error(
      "API_PROXY_TARGET must be an absolute http(s) origin, for example https://your-service.onrender.com.",
    );
  }

  const hasOriginOnlyPath = target.pathname === "" || target.pathname === "/";
  if (
    (target.protocol !== "http:" && target.protocol !== "https:") ||
    target.username.length > 0 ||
    target.password.length > 0 ||
    target.search.length > 0 ||
    target.hash.length > 0 ||
    !hasOriginOnlyPath
  ) {
    throw new Error(
      "API_PROXY_TARGET must be a bare http(s) origin without credentials, a path, a query string, or a fragment.",
    );
  }

  return target.origin;
}

/**
 * Returns the Next.js rewrites for the same-origin API proxy. With no target
 * configured, no rewrite is registered and local direct-API development keeps
 * working unchanged.
 */
export function createApiProxyRewrites(
  targetValue: string | undefined = process.env.API_PROXY_TARGET,
): ApiProxyRewrite[] {
  const target = normalizeApiProxyTarget(targetValue);
  if (!target) {
    return [];
  }

  return [
    {
      source: `${API_PREFIX}/:path*`,
      destination: `${target}${API_PREFIX}/:path*`,
    },
  ];
}
