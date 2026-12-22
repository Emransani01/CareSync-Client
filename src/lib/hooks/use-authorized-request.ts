"use client";

import { useCallback } from "react";

import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api/client";

/**
 * Runs an authenticated API operation and, on a 401, refreshes the session once
 * before retrying with the new in-memory token. 403s and other errors surface
 * unchanged so callers can show the Server's message.
 */
export function useAuthorizedRequest() {
  const { getAccessToken, getAuthGeneration, refresh } = useAuth();

  return useCallback(
    async <T,>(operation: (accessToken: string) => Promise<T>): Promise<T> => {
      const token = getAccessToken();
      if (!token) {
        throw new ApiError(401, "AUTH_REQUIRED", "Sign in is required.");
      }
      const generation = getAuthGeneration();
      try {
        return await operation(token);
      } catch (error) {
        if (!(error instanceof ApiError) || !error.isUnauthorized) {
          throw error;
        }
        if (getAuthGeneration() !== generation) {
          throw error;
        }
        const currentToken = getAccessToken();
        if (!currentToken) {
          throw error;
        }
        if (currentToken !== token) {
          return operation(currentToken);
        }
        const user = await refresh();
        const nextToken = getAccessToken();
        if (!user || !nextToken || getAuthGeneration() !== generation) {
          throw error;
        }
        return operation(nextToken);
      }
    },
    [getAccessToken, getAuthGeneration, refresh],
  );
}
