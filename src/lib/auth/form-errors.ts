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

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: "That email or password does not match our records.",
  AUTH_EMAIL_ALREADY_REGISTERED:
    "An account with this email already exists. Try signing in instead.",
  AUTH_ACCOUNT_SUSPENDED:
    "This account is currently unavailable. Contact CareSync support for help.",
  AUTH_OAUTH_DENIED: "Google sign-in was cancelled.",
  AUTH_OAUTH_CALLBACK_INVALID:
    "Google sign-in could not be completed. Please try again.",
  AUTH_OAUTH_STATE_INVALID:
    "Your Google sign-in session expired. Please try again.",
  GOOGLE_OAUTH_FAILED:
    "Google sign-in could not be completed. Please try again.",
  GOOGLE_OAUTH_NOT_CONFIGURED:
    "Google sign-in is temporarily unavailable. Please try another sign-in method.",
  GOOGLE_POPUP_BLOCKED:
    "Allow pop-ups for CareSync, then try Google sign-in again.",
  GOOGLE_SESSION_RESTORE_FAILED:
    "Google sign-in could not be confirmed. Please try again.",
  AUTH_GOOGLE_PROFILE_INVALID:
    "Google could not verify the account details. Try another sign-in method.",
  AUTH_GOOGLE_EMAIL_UNVERIFIED:
    "Verify your email with Google before continuing.",
  AUTH_ACCOUNT_LINK_REQUIRED:
    "An account with this email already exists. Sign in with that account first.",
  AUTH_GOOGLE_ACCOUNT_ALREADY_LINKED:
    "This Google account is already linked to another CareSync account.",
};

/** Maps auth failures to safe, consistent copy without displaying server internals. */
export function authErrorMessageFor(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "We couldn't complete that request. Please check your connection and try again.";
  }
  if (error.isNetworkError) {
    return "Unable to reach CareSync. Check your connection and try again.";
  }
  const knownMessage = AUTH_ERROR_MESSAGES[error.code];
  if (knownMessage) {
    return knownMessage;
  }
  if (error.status >= 500) {
    return "CareSync couldn't complete your request right now. Please try again.";
  }
  if (error.status === 401) {
    return "Your sign-in details could not be verified. Check them and try again.";
  }
  if (error.status === 409) {
    return "An account with these details may already exist. Try signing in.";
  }
  if (error.status === 429) {
    return "Too many attempts. Please wait a moment before trying again.";
  }
  if (error.status === 403) {
    return "CareSync couldn't authorize this sign-in. Please contact support if the issue continues.";
  }
  return "We couldn't complete that request. Please check your details and try again.";
}