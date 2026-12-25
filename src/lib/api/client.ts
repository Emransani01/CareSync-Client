import { z } from "zod";

/**
 * Shared CareSync API transport.
 *
 * Contract verified against the server source:
 *   - Base URL: NEXT_PUBLIC_API_BASE_URL (public, browser-visible only)
 *   - Success envelope: { success: true, data: ... }
 *   - Error envelope:   { success: false, error: { code, message, details? } }
 *   - Auth mutations (/auth/refresh, /auth/logout) require credentials plus
 *     X-CSRF-Token matching the readable `caresync_csrf` cookie.
 */

const DEFAULT_API_BASE_URL = "http://localhost:5000/api/v1";

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const baseUrl =
    configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return baseUrl.replace(/\/+$/, "");
}

export const apiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Requires a new sign-in (or a token refresh attempt). */
  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  /** Authenticated but not allowed (role, suspension, origin, CSRF). */
  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type QueryParams = Record<
  string,
  string | number | boolean | undefined
>;

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /**
   * Cookie behavior. Auth endpoints that set or read the refresh/CSRF cookies
   * must pass "include"; public discovery uses the default.
   */
  credentials?: RequestCredentials;
}

export interface TypedApiRequestOptions<Schema extends z.ZodType>
  extends ApiRequestOptions {
  schema: Schema;
}

function buildUrl(path: string, query?: QueryParams): string {
  // Absolute API bases (direct local development) are used unchanged. A
  // same-origin relative base such as `/api/v1` is resolved against the current
  // page URL so browser requests stay on the Vercel proxy origin.
  const url = new URL(
    `${getApiBaseUrl()}${path}`,
    typeof window === "undefined" ? undefined : window.location.href,
  );
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function performRawRequest(
  path: string,
  options: ApiRequestOptions,
): Promise<Response> {
  const {
    method = "GET",
    body,
    query,
    headers = {},
    signal,
    credentials = "omit",
  } = options;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
      credentials,
      cache:
        credentials === "include" || headers.authorization !== undefined
          ? "no-store"
          : "default",
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw cause;
    }
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the CareSync API. Please check your connection and try again.",
      cause,
    );
  }

  if (!response.ok) {
    const text = await response.text();
    let payload: unknown = null;
    if (text.length > 0) {
      try {
        payload = JSON.parse(text) as unknown;
      } catch {
        payload = null;
      }
    }
    const parsedError = apiErrorResponseSchema.safeParse(payload);
    if (parsedError.success) {
      throw new ApiError(
        response.status,
        parsedError.data.error.code,
        parsedError.data.error.message,
        parsedError.data.error.details,
      );
    }
    throw new ApiError(
      response.status,
      "UNKNOWN_ERROR",
      `The CareSync API responded with status ${response.status}.`,
    );
  }

  return response;
}

async function performRequest(
  path: string,
  options: ApiRequestOptions,
): Promise<{ status: number; payload: unknown }> {
  const response = await performRawRequest(path, options);
  const text = await response.text();
  let payload: unknown = null;
  if (text.length > 0) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = null;
    }
  }
  return { status: response.status, payload };
}

/** Performs a request and validates the JSON payload with a Zod schema. */
export async function apiRequest<Schema extends z.ZodType>(
  path: string,
  options: TypedApiRequestOptions<Schema>,
): Promise<z.infer<Schema>> {
  const { schema, ...requestOptions } = options;
  const { payload } = await performRequest(path, requestOptions);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(
      200,
      "INVALID_RESPONSE",
      "The CareSync API returned an unexpected response shape.",
      parsed.error.issues,
    );
  }
  return parsed.data;
}

/** Performs a request whose success response has no JSON body (for example 204). */
export async function apiRequestNoContent(
  path: string,
  options: ApiRequestOptions = {},
): Promise<void> {
  await performRequest(path, options);
}

/** Fetches a plain-text success response (for example a downloadable note). */
export async function apiText(
  path: string,
  options: ApiRequestOptions = {},
): Promise<string> {
  const response = await performRawRequest(path, options);
  return response.text();
}

/** Fetches a binary success response (for example a private document). */
export async function apiBlob(
  path: string,
  options: ApiRequestOptions = {},
): Promise<Blob> {
  const response = await performRawRequest(path, options);
  return response.blob();
}
