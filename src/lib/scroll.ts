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
