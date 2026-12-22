import type { ZodError } from "zod";

import { ApiError } from "@/lib/api/client";

export type FieldErrors = Record<string, string>;

/** First message per field path from a client-side Zod error. */
export function zodFieldErrors(error: ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".");
    if (key.length > 0 && errors[key] === undefined) {
      errors[key] = issue.message;
    }
  }
  return errors;
}

/**
 * Maps the Server's validation details (`[{ path, code, message }]`) onto form
 * fields. Unrecognized shapes are ignored and surfaced by the general message.
 */
export function apiFieldErrors(error: ApiError): FieldErrors {
  const errors: FieldErrors = {};
  if (!Array.isArray(error.details)) {
    return errors;
  }
  for (const detail of error.details) {
    if (detail === null || typeof detail !== "object") {
      continue;
    }
    const path = (detail as { path?: unknown }).path;
    const message = (detail as { message?: unknown }).message;
    if (typeof path === "string" && typeof message === "string") {
      if (errors[path] === undefined) {
        errors[path] = message;
      }
    }
  }
  return errors;
}

/** Safe, user-facing message for any thrown error. */
export function errorMessageFor(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
