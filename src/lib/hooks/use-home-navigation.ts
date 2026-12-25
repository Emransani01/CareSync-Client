"use client";

import { useCallback } from "react";
import { usePathname } from "next/navigation";

import { scrollToTop } from "@/lib/scroll";

/**
 * Click handler for links that point at the homepage.
 *
 * Next.js treats a link to the current pathname as a no-op: it neither
 * navigates nor resets the scroll position. When the visitor is already on
 * `/` this handler explicitly returns them to the top; on any other route the
 * normal navigation (which starts at the top) is left untouched.
 */
export function useHomeNavigation(): () => void {
  const pathname = usePathname();

  return useCallback(() => {
    if (pathname === "/") {
      scrollToTop();
    }
  }, [pathname]);
}
