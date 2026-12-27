import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/client";
import { authErrorMessageFor } from "@/lib/auth/form-errors";

describe("authErrorMessageFor", () => {
  it.each([
    [
      new ApiError(409, "AUTH_EMAIL_ALREADY_REGISTERED", "private details"),
      "An account with this email already exists. Try signing in instead.",
    ],
    [
      new ApiError(400, "AUTH_OAUTH_DENIED", "private details"),
      "Google sign-in was cancelled.",
    ],
    [
      new ApiError(400, "GOOGLE_OAUTH_FAILED", "private details"),
      "Google sign-in could not be completed. Please try again.",
    ],
    [
      new ApiError(0, "NETWORK_ERROR", "private details"),
      "Unable to reach CareSync. Check your connection and try again.",
    ],
    [
      new ApiError(503, "INTERNAL_ERROR", "private details"),
      "CareSync couldn't complete your request right now. Please try again.",
    ],
  ])("returns safe guidance for %s", (error, expected) => {
    expect(authErrorMessageFor(error)).toBe(expected);
    expect(authErrorMessageFor(error)).not.toContain("private details");
  });

  it("does not show raw non-API errors", () => {
    expect(authErrorMessageFor(new Error("internal stack details"))).toBe(
      "We couldn't complete that request. Please check your connection and try again.",
    );
  });
});
