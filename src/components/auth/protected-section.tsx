import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

interface ProtectedSectionProps {
  title: string;
  description: string;
  badge?: string;
  children?: ReactNode;
}

/** Honest placeholder shell for protected areas that arrive in later batches. */
export function ProtectedSection({
  title,
  description,
  badge,
  children,
}: ProtectedSectionProps) {
  return (
    <section
      aria-labelledby="protected-section-title"
      className="mx-auto max-w-2xl rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-10"
    >
      {badge ? <Badge variant="demo">{badge}</Badge> : null}
      <h1
        id="protected-section-title"
        className="mt-4 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
      >
        {title}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
        {description}
      </p>
      {children ? <div className="mt-6">{children}</div> : null}
    </section>
  );
}
