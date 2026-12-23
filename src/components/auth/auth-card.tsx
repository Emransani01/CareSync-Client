import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface AuthCardProps {
  title: string;
  description: string;
  /** Optional small uppercase label above the title. */
  eyebrow?: string;
  /** Optional decorative status badge aligned with the title. */
  badge?: ReactNode;
  /** `plain` removes the card chrome for the Sign In split-screen panel. */
  variant?: "card" | "plain";
  /**
   * Tighter desktop rhythm for long registration forms. It never affects the
   * `plain` Sign In variant or the mobile/tablet layout.
   */
  compact?: boolean;
  className?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared visual shell for the login and registration forms. */
export function AuthCard({
  title,
  description,
  eyebrow,
  badge,
  variant = "card",
  compact = false,
  className,
  children,
  footer,
}: AuthCardProps) {
  const isCompactCard = compact && variant === "card";
  return (
    <div
      className={cn(
        variant === "plain"
          ? "w-full bg-transparent"
          : "w-full rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-8",
        isCompactCard &&
          "lg:px-4 lg:py-3 lg:[&_label]:text-xs lg:[&_[data-slot=badge]]:px-2 lg:[&_[data-slot=badge]]:text-[10px]",
        className,
      )}
    >
      {eyebrow ? (
        <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
          {eyebrow}
        </p>
      ) : null}
      {eyebrow || badge ? (
        <div
          className={cn(
            "flex flex-wrap items-start justify-between gap-3",
            eyebrow ? "mt-2" : undefined,
            isCompactCard && "lg:gap-2",
          )}
        >
          <h1
            className={cn(
              "font-heading text-2xl font-extrabold tracking-tight text-balance text-slate-900 sm:text-3xl",
              isCompactCard && "lg:text-[1.35rem] lg:leading-7",
            )}
          >
            {title}
          </h1>
          {badge ? <div className="shrink-0 pt-1">{badge}</div> : null}
        </div>
      ) : (
        // Registration pages keep the original markup and wrapping.
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
      )}
      <p
        className={cn(
          "mt-2 text-sm leading-relaxed text-slate-600",
          isCompactCard && "lg:mt-1.5",
        )}
      >
        {description}
      </p>
      <div className={cn("mt-6", isCompactCard && "lg:mt-3")}>
        {children}
      </div>
      {footer ? (
        <div
          className={cn(
            "mt-6 border-t border-slate-100 pt-5 text-sm text-slate-600",
            isCompactCard && "lg:mt-2 lg:pt-2",
          )}
        >
          {footer}
        </div>
      ) : null}
    </div>
  );
}
