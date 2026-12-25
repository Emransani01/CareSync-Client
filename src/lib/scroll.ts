/**
 * Smoothly scrolls to a section on the current page. Falls back to an instant
 * jump when the visitor prefers reduced motion.
 */
export function scrollToSection(id: string): void {
  if (typeof document === "undefined") {
    return;
  }

  const target = document.getElementById(id);
  if (!target) {
    return;
  }

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  target.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });
}

/**
 * Returns the current page to the top. Used when a homepage link is clicked
 * while already on `/`, where Next.js performs no navigation and therefore no
 * scroll reset.
 */
export function scrollToTop(): void {
  if (typeof window === "undefined") {
    return;
  }

  const prefersReducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  window.scrollTo({
    top: 0,
    left: 0,
    behavior: prefersReducedMotion ? "auto" : "smooth",
  });
}

/**
 * Instantly resets the scroll position, bypassing the global
 * `scroll-behavior: smooth` (used on homepage reloads).
 */
export function scrollToTopInstant(): void {
  if (typeof window === "undefined") {
    return;
  }

  const root = document.documentElement;
  const previous = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";
  window.scrollTo(0, 0);
  root.style.scrollBehavior = previous;
}
