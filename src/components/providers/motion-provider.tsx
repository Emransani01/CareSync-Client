"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

/**
 * Applies Motion's reduced-motion setting globally so animations respect the
 * visitor's operating-system preference.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
