"use client";

import { useCallback, useEffect, useState } from "react";

export type ApiResourceStatus = "loading" | "success" | "error";

export interface ApiResourceResult<T> {
  status: ApiResourceStatus;
  /**
   * Resolved data. While a new loader/reload is in flight, the last successful
   * data is retained so callers can keep content on screen and show an inline
   * refreshing indicator instead of collapsing the layout.
   */
  data: T | null;
  error: Error | null;
  isLoading: boolean;
  isError: boolean;
  /** True while re-fetching with previous successful data still available. */
  isRefreshing: boolean;
  /** True on the first load (or after an error) when there is no data to show. */
  isInitialLoading: boolean;
  reload: () => void;
}

interface ResourceState<T> {
  loader: ((signal: AbortSignal) => Promise<T>) | null;
  reloadKey: number;
  data: T | null;
  error: Error | null;
}

/**
 * Minimal data-fetching hook with loading/error/retry state and abort support.
 *
 * `loader` MUST be stable across renders (wrap it in `useCallback` with its
 * query dependencies). A new loader identity triggers a new request.
 */
export function useApiResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
): ApiResourceResult<T> {
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<ResourceState<T>>({
    loader: null,
    reloadKey: -1,
    data: null,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    loader(controller.signal).then(
      (data) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({ loader, reloadKey, data, error: null });
      },
      (error: unknown) => {
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === "AbortError")
        ) {
          return;
        }
        setState({
          loader,
          reloadKey,
          data: null,
          error:
            error instanceof Error
              ? error
              : new Error("The request failed."),
        });
      },
    );
    return () => controller.abort();
  }, [loader, reloadKey]);

  const reload = useCallback(() => setReloadKey((value) => value + 1), []);
  const isCurrent = state.loader === loader && state.reloadKey === reloadKey;
  // Failed states never masquerade as stale data; a successful previous result
  // is kept only while the next request for a changed loader/reload is pending.
  const staleData =
    !isCurrent && state.error === null ? state.data : null;
  const isRefreshing = !isCurrent && staleData !== null;
  const isInitialLoading = !isCurrent && staleData === null;

  return {
    status: isCurrent ? (state.error ? "error" : "success") : "loading",
    data: isCurrent ? state.data : staleData,
    error: isCurrent ? state.error : null,
    isLoading: !isCurrent,
    isError: isCurrent && state.error !== null,
    isRefreshing,
    isInitialLoading,
    reload,
  };
}
