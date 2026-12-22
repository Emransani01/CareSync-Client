import { Quote, Star } from "lucide-react";

import { cn } from "@/lib/utils";
import { toneStyles } from "../tone";
import type { DemoTestimonial } from "../types";

export function TestimonialCard({
  testimonial,
}: {
  testimonial: DemoTestimonial;
}) {
  const tone = toneStyles[testimonial.tone];

  return (
    <figure className="relative flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-card sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <div
          className="flex items-center gap-0.5"
          role="img"
          aria-label="Rated 5 out of 5 stars (demo testimonial)"
        >
          {Array.from({ length: 5 }).map((_, index) => (
            <Star
              key={index}
              aria-hidden="true"
              className="size-4 fill-amber-400 text-amber-400"
            />
          ))}
        </div>
        <Quote aria-hidden="true" className="size-7 text-emerald-100" />
      </div>

      <blockquote className="mt-5 flex-1 text-[0.95rem] leading-relaxed text-slate-700">
        “{testimonial.quote}”
      </blockquote>

      <figcaption className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5">
        <span
          aria-hidden="true"
          className={cn(
            "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ring-1",
            tone.tile,
          )}
        >
          {testimonial.initials}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900">
            {testimonial.author}
          </p>
          <p className="text-xs text-slate-500">{testimonial.persona}</p>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[0.6rem] font-semibold tracking-wide text-amber-700 uppercase ring-1 ring-amber-600/15">
          Demo
        </span>
      </figcaption>
    </figure>
  );
}
