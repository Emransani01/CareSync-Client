import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

import { useApiResource } from "@/lib/hooks/use-api-resource";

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
});
