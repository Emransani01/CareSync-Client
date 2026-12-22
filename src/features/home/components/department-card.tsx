import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { toneStyles } from "../tone";
import type { Department } from "../types";

export function DepartmentCard({ department }: { department: Department }) {
  const Icon = department.icon;
  const tone = toneStyles[department.tone];

  return (
    <article className="group relative flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-card sm:p-7">
      <div className="flex items-center gap-4">
        <span
          className={cn(
            "inline-flex size-13 shrink-0 items-center justify-center rounded-2xl ring-1 transition-transform duration-300 group-hover:scale-105",
            tone.tile,
          )}
        >
          <Icon aria-hidden="true" className="size-6" strokeWidth={2} />
        </span>
        <div>
          <h3 className="font-heading text-xl font-bold text-slate-900">
            {department.name}
          </h3>
          <p className="mt-0.5 text-[0.7rem] font-semibold tracking-[0.14em] text-slate-500 uppercase">
            Department
          </p>
        </div>
      </div>

      <p className="mt-5 text-sm leading-relaxed text-slate-600">
        {department.description}
      </p>

      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        {department.focusAreas.map((area) => (
          <span
            key={area}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium ring-1",
              tone.chip,
            )}
          >
            {area}
          </span>
        ))}
      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <Link
          href="/#doctors"
          className="inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-emerald-700 transition-colors hover:text-emerald-800 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
        >
          Find a specialist
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </article>
  );
}
