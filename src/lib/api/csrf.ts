/**
 * Auth cookie names are fixed server constants (server/src/config/auth.ts and
 * server/src/auth/cookies.ts), not environment variables.
 *
 * - `caresync_refresh` is HttpOnly and must never be read by browser code.
 * - `caresync_csrf` is intentionally readable so the client can copy it into
 *   the X-CSRF-Token header for /auth/refresh and /auth/logout.
 */
export const REFRESH_COOKIE_NAME = "caresync_refresh";
export const CSRF_COOKIE_NAME = "caresync_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

/** Reads a non-HttpOnly cookie by name. Returns undefined outside the browser. */
export function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }
  const prefix = `${name}=`;
  for (const entry of document.cookie.split(";")) {
    const trimmed = entry.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return undefined;
}

/**
 * Double-submit CSRF headers for cookie-authenticated auth mutations. The
 * refresh cookie itself is HttpOnly and is sent by the browser only.
 */
export function csrfHeaders(): Record<string, string> {
  const token = readCookie(CSRF_COOKIE_NAME);
  return token ? { [CSRF_HEADER_NAME]: token } : {};
}
