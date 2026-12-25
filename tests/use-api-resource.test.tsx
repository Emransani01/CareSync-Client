import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

import { useApiResource } from "@/lib/hooks/use-api-resource";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useApiResource", () => {
  it("exposes loading then success data", async () => {
    const loader = vi.fn(async () => "loaded-value");
    const { result } = renderHook(() => useApiResource(loader));

    expect(result.current.status).toBe("loading");
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("loaded-value");
    expect(result.current.error).toBeNull();
    expect(result.current.isError).toBe(false);
  });

  it("captures failures and supports retry", async () => {
    let attempt = 0;
    const loader = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("Synthetic failure");
      }
      return "recovered";
    });
    const { result } = renderHook(() => useApiResource(loader));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error?.message).toBe("Synthetic failure");
    expect(result.current.data).toBeNull();

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("recovered");
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("keeps stale data and flags a refresh while reloading", async () => {
    const second = deferred<string>();
    const loader = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockResolvedValueOnce("first")
      .mockImplementationOnce(() => second.promise);
    const { result } = renderHook(() => useApiResource(loader));

    await waitFor(() => expect(result.current.status).toBe("success"));

    act(() => result.current.reload());
    expect(result.current.status).toBe("loading");
    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBe("first");
    expect(result.current.isRefreshing).toBe(true);
    expect(result.current.isInitialLoading).toBe(false);

    await act(async () => {
      second.resolve("second");
    });
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("second");
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.isInitialLoading).toBe(false);
  });

  it("drops stale data and reports the error when a reload fails", async () => {
    const loader = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockResolvedValueOnce("first")
      .mockRejectedValueOnce(new Error("Synthetic refresh failure"));
    const { result } = renderHook(() => useApiResource(loader));

    await waitFor(() => expect(result.current.status).toBe("success"));

    act(() => result.current.reload());
    expect(result.current.data).toBe("first");
    expect(result.current.isRefreshing).toBe(true);

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.data).toBeNull();
    expect(result.current.error?.message).toBe("Synthetic refresh failure");
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.isInitialLoading).toBe(false);
  });

  it("marks the first load after an error as initial loading", async () => {
    const retry = deferred<string>();
    const loader = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockRejectedValueOnce(new Error("Synthetic failure"))
      .mockImplementationOnce(() => retry.promise);
    const { result } = renderHook(() => useApiResource(loader));

    await waitFor(() => expect(result.current.status).toBe("error"));

    act(() => result.current.reload());
    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBeNull();
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.isInitialLoading).toBe(true);

    await act(async () => {
      retry.resolve("recovered");
    });
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("recovered");
  });

  it("aborts the in-flight request on unmount and ignores its result", async () => {
    const pending = deferred<string>();
    const received: { signal?: AbortSignal } = {};
    const loader = vi.fn((signal: AbortSignal) => {
      received.signal = signal;
      return pending.promise;
    });
    const { unmount } = renderHook(() => useApiResource(loader));

    expect(loader).toHaveBeenCalledTimes(1);
    expect(received.signal).toBeDefined();
    expect(received.signal?.aborted).toBe(false);

    unmount();
    expect(received.signal?.aborted).toBe(true);

    await act(async () => {
      pending.resolve("late result");
    });
    expect(received.signal?.aborted).toBe(true);
  });

  it("aborts the previous request when the loader changes and ignores its result", async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const signals: AbortSignal[] = [];
    const firstLoader = vi.fn((signal: AbortSignal) => {
      signals.push(signal);
      return first.promise;
    });
    const secondLoader = vi.fn((signal: AbortSignal) => {
      signals.push(signal);
      return second.promise;
    });
    const { result, rerender } = renderHook(
      ({ loader }) => useApiResource(loader),
      { initialProps: { loader: firstLoader } },
    );

    expect(result.current.isInitialLoading).toBe(true);

    rerender({ loader: secondLoader });
    expect(signals[0]?.aborted).toBe(true);
    expect(secondLoader).toHaveBeenCalledTimes(1);
    expect(result.current.isInitialLoading).toBe(true);

    await act(async () => {
      first.resolve("stale first result");
    });
    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBeNull();

    await act(async () => {
      second.resolve("fresh result");
    });
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("fresh result");
  });
});
