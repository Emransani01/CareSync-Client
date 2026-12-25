"use client";

import { useEffect, useLayoutEffect } from "react";

import { scrollToTopInstant } from "@/lib/scroll";

// Layout effects are skipped during SSR without the usual React warning.
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * True for an F5/Ctrl+R reload of this document, including hash URLs such as
 * `/#departments`. Back/Forward navigations are `back_forward`, not `reload`.
 */
function isReloadNavigation(): boolean {
  if (typeof performance === "undefined") {
    return false;
  }
  const entries = performance.getEntriesByType?.("navigation") as
    | PerformanceNavigationTiming[]
    | undefined;
  if (entries && entries.length > 0) {
    return entries[0]?.type === "reload";
  }
  // Legacy Navigation Timing fallback (type 1 === reload).
  const legacy = performance as Performance & {
    navigation?: { type?: number };
  };
  return legacy.navigation?.type === 1;
}

/**
 * Homepage-only scroll reset: a page reload always restarts at the top, even
 * when the URL carries a section hash or the browser restores the previous
 * position. It does nothing on normal navigations, so Back/Forward restoration
 * keeps working, and it is mounted only by the homepage.
 */
export function HomeScrollReset() {
  useIsomorphicLayoutEffect(() => {
    if (isReloadNavigation()) {
      scrollToTopInstant();
    }
  }, []);

  return null;
}
