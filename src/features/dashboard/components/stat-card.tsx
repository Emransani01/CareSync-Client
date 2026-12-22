import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type StatTone = "emerald" | "sky" | "amber" | "rose" | "slate";

const TONE_STYLES: Record<StatTone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  sky: "bg-sky-50 text-sky-700 ring-sky-600/10",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/10",
  rose: "bg-rose-50 text-rose-700 ring-rose-600/10",
  slate: "bg-slate-100 text-slate-700 ring-slate-600/10",
};

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: StatTone;
  className?: string;
}

/** Compact metric card used by every dashboard overview/analytics page. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "emerald",
  className,
}: StatCardProps) {
  return (
    <article
      className={cn(
        "rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {label}
          </p>
          <p className="mt-2 font-heading text-2xl font-extrabold break-words text-slate-900">
            {value}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex size-10 shrink-0 items-center justify-center rounded-2xl ring-1",
            TONE_STYLES[tone],
          )}
        >
          <Icon aria-hidden="true" className="size-5" />
        </span>
      </div>
      {hint ? <p className="mt-3 text-xs text-slate-500">{hint}</p> : null}
    </article>
  );
}
