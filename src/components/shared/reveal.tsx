"use client";

import type { ReactNode } from "react";
import { motion, type Transition } from "motion/react";

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: "div" | "li" | "article";
}

const VIEWPORT = { once: true, margin: "0px 0px -72px 0px" };
const EASE: Transition["ease"] = [0.22, 1, 0.36, 1];

/**
 * Subtle scroll-triggered entrance used for below-the-fold sections.
 * MotionConfig (reducedMotion="user") respects the visitor's OS setting.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
  as = "div",
}: RevealProps) {
  const initial = { opacity: 0, y };
  const whileInView = { opacity: 1, y: 0 };
  const transition: Transition = { duration: 0.55, delay, ease: EASE };
  const viewport = VIEWPORT;

  if (as === "li") {
    return (
      <motion.li
        className={className}
        initial={initial}
        whileInView={whileInView}
        viewport={viewport}
        transition={transition}
      >
        {children}
      </motion.li>
    );
  }

  if (as === "article") {
    return (
      <motion.article
        className={className}
        initial={initial}
        whileInView={whileInView}
        viewport={viewport}
        transition={transition}
      >
        {children}
      </motion.article>
    );
  }

  return (
    <motion.div
      className={className}
      initial={initial}
      whileInView={whileInView}
      viewport={viewport}
      transition={transition}
    >
      {children}
    </motion.div>
  );
}
